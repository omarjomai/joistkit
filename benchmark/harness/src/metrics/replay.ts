// Replays agent tool calls over file contents so attribution and rework compare whole lines, even
// when an edit only carries a fragment of a line (Claude Code Edit, research R5, R6).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ToolCall } from '../schemas.ts';
import { meaningfulLines } from './lines.ts';

/** Meaningful lines a tool call added to and removed from the workspace, in call order. */
export interface LineChange {
  index: number;
  path?: string;
  added: string[];
  removed: string[];
}

/** Content of a workspace-relative file at the start of the run, if known. */
export type StartFile = (relPath: string) => string | undefined;

const without = (lines: readonly string[], drop: ReadonlySet<string>): string[] => lines.filter((l) => !drop.has(l));

export function toWorkspacePath(p: string, workspace: string): string {
  const slashed = p.replace(/\\/g, '/');
  const root = `${workspace.replace(/\\/g, '/').replace(/\/$/, '')}/`;
  return (slashed.startsWith(root) ? slashed.slice(root.length) : slashed).replace(/^\.\//, '');
}

export function replay(calls: readonly ToolCall[], workspace: string, startFile: StartFile = () => undefined): LineChange[] {
  // Known content per path; null = changed by a call we cannot replay (patch), so unknown from then on.
  const files = new Map<string, string | null>();
  const contentOf = (p: string): string | undefined => (files.has(p) ? (files.get(p) ?? undefined) : startFile(p));

  return calls.map((call, index): LineChange => {
    const p = call.path === undefined ? undefined : toWorkspacePath(call.path, workspace);
    if (p && (call.kind === 'write' || call.kind === 'edit')) {
      const before = contentOf(p);
      let after: string | undefined;
      if (call.kind === 'write') after = call.addedText;
      else if (before !== undefined && call.removedText && before.includes(call.removedText)) {
        after = before.split(call.removedText).join(call.addedText);
      }
      if (after !== undefined) {
        files.set(p, after);
        const was = meaningfulLines(before ?? '');
        const now = meaningfulLines(after);
        return { index, path: p, added: without(now, new Set(was)), removed: without(was, new Set(now)) };
      }
      files.set(p, null); // edit on content we do not know: fall back to the fragment lines below
    }
    if (p && call.kind === 'patch') files.set(p, null);
    const added = meaningfulLines(call.kind === 'shell' ? call.inputText : call.addedText);
    return { index, path: p, added, removed: meaningfulLines(call.removedText) };
  });
}

/** Reads start-state files from the run's final bundle (evidence only, SC-003). */
export function bundleStartFiles(bundle: string, startCommit: string): { read: StartFile; dispose: () => void } {
  if (!existsSync(bundle)) return { read: () => undefined, dispose: () => {} };
  let gitDir: string | null = null;
  const read: StartFile = (rel) => {
    if (!gitDir) {
      gitDir = mkdtempSync(path.join(os.tmpdir(), 'bench-start-'));
      execFileSync('git', ['clone', '--bare', '--quiet', bundle, gitDir], { stdio: 'ignore' });
    }
    try {
      return execFileSync('git', ['--git-dir', gitDir, 'show', `${startCommit}:${rel}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
    } catch {
      return undefined; // file did not exist at the start
    }
  };
  return { read, dispose: () => gitDir && rmSync(gitDir, { recursive: true, force: true }) };
}
