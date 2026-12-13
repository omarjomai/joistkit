// T034: a fresh shell installs, type-checks, lints, tests and builds with no file changed (V1–V2);
// it runs locally against the development database on 127.0.0.1 (V2b); port conflicts name their
// variable; and a shell generated inside the toolkit's own workspace stays a standalone workspace.
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate, hashTree, httpStatus, ok, start, toolkitRoot, waitFor } from './e2e-helpers.ts';

const compose = ['compose', '-f', 'compose.yaml', '-f', 'compose.dev.yaml'];
const ports = { app: '43110', web: '43173', db: '43432' };
const env = { APP_PORT: ports.app, WEB_DEV_PORT: ports.web, DEV_DB_PORT: ports.db };

let shell: string;
beforeAll(() => {
  shell = generate('acme-portal', freshScratch('local'));
});
afterAll(() => {
  exec('docker', [...compose, 'down', '-v', '--remove-orphans'], shell, env);
});

function occupy(port: string): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(Number(port), () => resolve(server));
  });
}

describe('fresh shell, local checks (V1–V2)', () => {
  it('install, typecheck, lint, test and build all pass and change no file', () => {
    ok('pnpm', ['install', '--frozen-lockfile'], shell);
    const before = hashTree(shell);
    for (const step of ['typecheck', 'lint', 'test', 'build']) ok('pnpm', [step], shell);
    expect(hashTree(shell)).toEqual(before);
  });

  it('every check of the list that needs no container passes through the runner and changes no file', () => {
    const list = JSON.parse(readFileSync(path.join(shell, 'joist.checks.json'), 'utf8')) as { checks: { id: string; tools?: string[] }[] };
    const ids = list.checks.filter((c) => c.id !== 'install' && !(c.tools ?? []).includes('docker') && c.id !== 'e2e').map((c) => c.id);
    expect(ids.length).toBeGreaterThanOrEqual(6);
    const before = hashTree(shell);
    ok('node', ['scripts/checks.mjs', ...ids], shell);
    expect(hashTree(shell)).toEqual(before);
  });
});

describe('local run against the development database (V2b)', () => {
  it('db:up publishes the database on 127.0.0.1 only', () => {
    ok('pnpm', ['db:up'], shell, env);
    const port = ok('docker', [...compose, 'port', 'db', '5432'], shell, env).trim();
    expect(port).toBe(`127.0.0.1:${ports.db}`);
    const bindings = ok('docker', [...compose, 'ps', '--format', '{{.Publishers}}', 'db'], shell, env);
    expect(bindings).not.toMatch(/0\.0\.0\.0|\[::\]|:::/);
  });

  it('pnpm dev serves the start page, which reports "API healthy"', async () => {
    const dev = start('pnpm', ['dev'], shell, env);
    try {
      await waitFor(async () => (await httpStatus(`http://localhost:${ports.web}/api/health`)) === 200, 180_000, 'pnpm dev');
      ok('pnpm', ['test:e2e'], shell, { E2E_BASE_URL: `http://localhost:${ports.web}` });
      // Template version 2 ships one migration: the primitives' runtime tables (spec 004).
      expect(dev.output()).toContain('Migrations: 1 applied');
    } finally {
      await dev.stop();
    }
  });

  it('a second start applies no migration', () => {
    const out = ok('pnpm', ['db:migrate'], shell, env);
    expect(out).toContain('Migrations: 0 applied, database up to date.');
  });

  it('a taken APP_PORT makes the API exit naming APP_PORT', async () => {
    const blocker = await occupy(ports.app);
    try {
      const r = exec('pnpm', ['--filter', '@app/api', 'start'], shell, env);
      expect(r.code).not.toBe(0);
      expect(r.out).toContain(`APP_PORT ${ports.app} is already in use`);
    } finally {
      blocker.close();
    }
  });

  it('a taken WEB_DEV_PORT makes pnpm dev exit naming WEB_DEV_PORT', async () => {
    const blocker = await occupy(ports.web);
    try {
      const r = exec('pnpm', ['dev'], shell, env);
      expect(r.code).not.toBe(0);
      expect(r.out).toContain(`WEB_DEV_PORT ${ports.web} is already in use`);
    } finally {
      blocker.close();
    }
  });
});

describe('shell generated inside another workspace (G2)', () => {
  it('installs from its own lockfile and builds, without joining the toolkit workspace', () => {
    const nested = path.join(toolkitRoot, 'nested-probe');
    exec('rm', ['-rf', nested], toolkitRoot);
    try {
      generate('nested-probe', toolkitRoot);
      // --frozen-lockfile fails if pnpm used the toolkit's workspace, whose lockfile lacks this app.
      ok('pnpm', ['install', '--frozen-lockfile'], nested);
      ok('pnpm', ['build'], nested);
      expect(ok('pnpm', ['ls', '--depth', '-1', '--json'], nested)).toContain('nested-probe');
    } finally {
      exec('rm', ['-rf', nested], toolkitRoot);
    }
  });
});
