// The local CI command (003 quickstart V5, V6; 005 contracts/check-list.md). Its steps come from the
// app's check list: step 0 is the preflight, steps 1 to N are the entries of joist.checks.json in
// order, and the `always` entries run even after a failure. The expected sequences follow one rule:
// 0, the entries up to the failing one, then the `always` entries. CI builds and starts everything
// in its own compose project (<app>-ci) on its own port, and leaves nothing running.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate, ok } from './e2e-helpers.ts';

/** The ids of the check list, in order. The step number of an entry is its position, from 1. */
const IDS = ['install', 'build-contracts', 'typecheck-api', 'app-loads', 'generated-current', 'typecheck-web', 'lint', 'boundaries', 'duplication', 'security', 'silencing', 'unit-tests', 'isolation', 'image', 'up', 'healthy', 'e2e', 'down'];
const LAST = IDS.length;
const step = (id: string) => IDS.indexOf(id) + 1;
const upTo = (id: string) => Array.from({ length: step(id) + 1 }, (_, i) => i);

const CI_PROJECT = 'acme-portal-ci';
let shell: string;
const images = () => ok('docker', ['images', '-q', `${CI_PROJECT}-app`], shell).trim();
const running = () => ok('docker', ['ps', '-a', '-q', '--filter', `label=com.docker.compose.project=${CI_PROJECT}`], shell).trim();
const volumes = () => ok('docker', ['volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${CI_PROJECT}`], shell).trim();
/** Removes what CI left in its own compose project: containers, volume and the image it built. */
const removeCiProject = () => exec('docker', ['compose', '-p', CI_PROJECT, 'down', '-v', '--rmi', 'local', '--remove-orphans'], shell);
const stepNumbers = (out: string) => [...out.matchAll(/== CI step (\d+):/g)].map((m) => Number(m[1]));
const stepIds = (out: string) => [...out.matchAll(/== CI step \d+: .*\[([a-z0-9-]+)\]$/gm)].map((m) => m[1]);

beforeAll(() => {
  shell = generate('acme-portal', freshScratch('ci'));
});
afterAll(() => {
  removeCiProject();
});

describe('local CI (V5)', () => {
  it('passes step 0 and every entry of the check list in order, and leaves no container or volume', () => {
    const out = ok('bash', ['scripts/ci.sh'], shell);
    expect(stepNumbers(out)).toEqual(upTo('down'));
    expect(stepIds(out)).toEqual(IDS);
    const list = JSON.parse(readFileSync(path.join(shell, 'joist.checks.json'), 'utf8')) as { checks: { id: string }[] };
    expect(list.checks.map((c) => c.id)).toEqual(IDS);
    expect(out).toContain(`CI passed: steps 0–${LAST}.`);
    // The image CI built carries the CI project's name: the app name reached the check list.
    expect(images()).not.toBe('');
    expect(running()).toBe('');
    expect(volumes()).toBe('');
  });

  it('the hosted workflow calls the same script', () => {
    const workflow = readFileSync(path.join(shell, '.github/workflows/ci.yml'), 'utf8');
    expect(workflow).toContain('run: bash scripts/ci.sh');
    // The pinned Semgrep install, with its version read from the check list (spec 005, FR-024).
    expect(workflow).toContain(`run: pipx install "semgrep==$(node -p "require('./joist.checks.json').tools.semgrep.requires")"`);
    expect(workflow.indexOf('pipx install')).toBeLessThan(workflow.indexOf('run: bash scripts/ci.sh'));
    for (const use of workflow.matchAll(/uses: (\S+)/g)) expect(use[1]).toMatch(/@[0-9a-f]{40}$/);
  });
});

describe('CI stops on failure (V6)', () => {
  it('a failing unit test stops at the unit-tests step: no image is built, and cleanup still runs', () => {
    removeCiProject();
    expect(images()).toBe('');
    const test = path.join(shell, 'apps/api/test/health.test.ts');
    const original = readFileSync(test, 'utf8');
    const broken = original.replace('expect(res.status).toBe(200);', 'expect(res.status).toBe(201);');
    expect(broken).not.toBe(original);
    writeFileSync(test, broken);
    try {
      const r = exec('bash', ['scripts/ci.sh'], shell);
      expect(r.code).not.toBe(0);
      expect(stepNumbers(r.out)).toEqual([...upTo('unit-tests'), LAST]);
      expect(r.out).toContain('CI failed at unit-tests');
      expect(images()).toBe('');
      expect(running()).toBe('');
    } finally {
      writeFileSync(test, original);
    }
  });

  it('a missing Docker Compose stops at step 0 and names the prerequisite', () => {
    // A fake `docker` first on PATH whose `compose` subcommand does not exist.
    const fakeBin = path.join(path.dirname(shell), 'fake-bin');
    mkdirSync(fakeBin, { recursive: true });
    writeFileSync(path.join(fakeBin, 'docker'), '#!/bin/sh\necho "docker: unknown command" >&2\nexit 1\n');
    chmodSync(path.join(fakeBin, 'docker'), 0o755);
    const r = exec('bash', ['scripts/ci.sh'], shell, { PATH: `${fakeBin}:${process.env.PATH}` });
    expect(r.code).not.toBe(0);
    expect(r.out).toContain('CI preflight failed: Docker with Compose v2 is required');
    expect(stepNumbers(r.out)).toEqual([0, LAST]);
  });
});
