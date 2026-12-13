// Run workspaces outside benchmark/ (plan.md Structure Decision, research R2).
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BenchError } from './io.ts';
import { agentRunsDir, benchPath } from './paths.ts';
import type { Agent } from './schemas.ts';
import { run, runOk } from './proc.ts';
import { meaningfulLines, type PathFilter } from './metrics/lines.ts';
import { renderTaskForAgent, type Task } from './tasks.ts';

// safe.directory: workspaces contain files owned by the agent user (research R2).
const GIT_ID = ['-c', 'user.name=bench', '-c', 'user.email=bench@localhost', '-c', 'commit.gpgsign=false', '-c', 'safe.directory=*'];

const git = (dir: string, args: string[]): Promise<string> => runOk('git', ['-C', dir, ...GIT_ID, ...args]);

/** Writes the files of `ref` in the repository `repo` into `dir`, without any git history. */
async function extractTree(repo: string, ref: string, dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'bench-tree-'));
  try {
    const tar = path.join(tmp, 'tree.tar');
    await git(repo, ['archive', '--format=tar', '-o', tar, ref]);
    // -m: files get the extraction time, not the commit time. Seed commits share one fixed date, so
    // two variants' files of the same size would look unchanged to Docker's build-context transfer,
    // which then reused another variant's file in the image (found while writing the T031/T033 checks).
    await runOk('tar', ['-xmf', tar, '-C', dir]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Writes the tree of `<bundle>@<tag>` (or nothing for `empty`) into `dir`, with NO git history,
 * so agents cannot check out other seed variants or the reference solution.
 */
export async function materializeStart(start: string, dir: string, patchFile?: string): Promise<void> {
  mkdirSync(dir, { recursive: true });
  if (start !== 'empty') {
    const [bundle, tag] = start.split('@') as [string, string];
    const bundleFile = benchPath('seeds', `${bundle}.bundle`);
    if (!existsSync(bundleFile)) throw new BenchError(`Seed bundle not found: ${bundleFile}`);
    const clone = mkdtempSync(path.join(os.tmpdir(), 'bench-seed-'));
    try {
      await runOk('git', ['clone', '--quiet', '--no-checkout', bundleFile, clone]);
      await extractTree(clone, tag, dir);
    } finally {
      rmSync(clone, { recursive: true, force: true });
    }
  }
  if (patchFile) await runOk('git', ['apply', patchFile], { cwd: dir });
}

/**
 * Writes the tree of `commit` from a run's repository (its workspace, or a clone restored from
 * `final.bundle`) into `dir`, without history. The before phase builds the start state from it
 * (research R8); callers put `dir` in an operator-only temporary folder that agents never see.
 */
export async function materializeCommit(repo: string, commit: string, dir: string): Promise<void> {
  await extractTree(repo, commit, dir);
}

/**
 * File mode mask for everything the harness writes. Group-writable, so the agent's group can change
 * what the harness created; world-readable, because container images built from a workspace often
 * run as a non-root user that must read the copied files. Isolation comes from the per-agent work
 * root (mode 2770), which other users cannot enter, not from the file modes inside it (research R2).
 */
export const HARNESS_UMASK = 0o002;

/** `--shared=group`: the agent user and the harness both write objects into the same repository. */
export async function initRepo(dir: string): Promise<void> {
  await runOk('git', ['init', '--quiet', '--shared=group', '-b', 'main', dir]);
}

/** The agent's group may write everywhere in the workspace; directories keep the setgid group (research R2). */
export async function shareWithAgentGroup(dir: string): Promise<void> {
  await runOk('chmod', ['-R', 'g+rwX', dir]);
  await runOk('find', [dir, '-type', 'd', '-exec', 'chmod', 'g+s', '{}', '+']);
}

/** After a run ends, only the operator may enter its workspace, so later runs cannot read it. */
export function closeToAgent(dir: string): void {
  chmodSync(dir, 0o700);
}

/** Commits everything (respecting the agent's .gitignore) and returns HEAD. */
export async function snapshot(dir: string, message: string): Promise<string> {
  await git(dir, ['add', '-A']);
  await git(dir, ['commit', '--quiet', '--allow-empty', '--no-verify', '-m', message]);
  return (await git(dir, ['rev-parse', 'HEAD'])).trim();
}

export interface Workspace {
  dir: string;
  startCommit: string;
}

export async function createWorkspace(runId: string, agent: Agent, task: Task): Promise<Workspace> {
  const dir = path.join(agentRunsDir(agent), runId);
  if (existsSync(dir)) throw new BenchError(`Workspace already exists: ${dir}`);
  await materializeStart(task.meta.start, dir);
  await initRepo(dir);
  writeFileSync(path.join(dir, 'TASK.md'), renderTaskForAgent(task));
  writeFileSync(path.join(dir, 'STACK.md'), readFileSync(benchPath('stack-profile.md'), 'utf8'));
  const startCommit = await snapshot(dir, 'bench: start state');
  await shareWithAgentGroup(dir);
  return { dir, startCommit };
}

export async function trackedFiles(dir: string, commit: string): Promise<string[]> {
  return (await git(dir, ['ls-tree', '-r', '--name-only', '-z', commit])).split('\0').filter(Boolean);
}

/** Meaningful lines of the start state, used to keep seed lines out of rework (research R6). */
export async function startStateLines(dir: string, commit: string, ignored: PathFilter): Promise<string[]> {
  const lines = new Set<string>();
  for (const file of await trackedFiles(dir, commit)) {
    if (ignored(file)) continue;
    const r = await run('git', ['-C', dir, 'show', `${commit}:${file}`]);
    if (r.code !== 0 || r.stdout.includes('\0')) continue;
    for (const l of meaningfulLines(r.stdout)) lines.add(l);
  }
  return [...lines].sort();
}

export async function diffBetween(dir: string, from: string, to: string): Promise<string> {
  return git(dir, ['diff', '--no-color', '--no-renames', '--no-ext-diff', '--unified=0', from, to]);
}

/** Diff of uncommitted changes (operator manual edits). */
export async function workingDiff(dir: string): Promise<string> {
  await git(dir, ['add', '-A', '--intent-to-add']);
  return git(dir, ['diff', '--no-color', '--no-renames', '--unified=0', 'HEAD']);
}

/** Full final workspace history, so a run can be rebuilt and re-checked later (analysis M4, FR-023). */
export async function bundleWorkspace(dir: string, file: string): Promise<void> {
  mkdirSync(path.dirname(file), { recursive: true });
  await git(dir, ['bundle', 'create', file, '--all']);
}

/** Recreates the final state of a run from its bundle into a fresh directory. */
export async function restoreFromBundle(bundleFile: string, commit: string, dir: string): Promise<void> {
  await runOk('git', ['clone', '--quiet', bundleFile, dir]);
  await git(dir, ['checkout', '--quiet', '--detach', commit]);
}
