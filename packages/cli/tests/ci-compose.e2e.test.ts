// T043: CI and verify run in their own compose project on their own port, so they never touch the
// app a developer has running (FR-023; contracts/check-list.md; contracts/seeded-violations.md,
// "Developer stack untouched" and "Port taken"). Known limit: one CI or verify run per machine at
// a time, because the port is fixed.
import { createServer, type Server } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cliMain, exec, freshScratch, generate, httpStatus, ok } from './e2e-helpers.ts';

const DEV_PROJECT = 'acme-portal';
const CI_PROJECT = 'acme-portal-ci';
// The developer's app gets a port of its own, as the other end-to-end files do (3000 may be taken).
const devEnv = { APP_PORT: '43160' };
// The shell CI and verify are started from: the developer's port, plus variables that would point
// the containers or the end-to-end tests elsewhere. The entries' own env wins over all of them.
const devShell = { ...devEnv, E2E_BASE_URL: 'http://localhost:9', COMPOSE_FILE: 'compose.elsewhere.yaml' };
let app: string;
const containers = (project: string) => ok('docker', ['ps', '-a', '-q', '--no-trunc', '--filter', `label=com.docker.compose.project=${project}`], app).trim().split('\n').filter(Boolean).sort();
const volumes = (project: string) => ok('docker', ['volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${project}`], app).trim().split('\n').filter(Boolean).sort();

beforeAll(() => {
  app = generate('acme-portal', freshScratch('ci-compose'));
  ok('pnpm', ['install', '--frozen-lockfile'], app);
  ok('docker', ['compose', 'up', '-d', '--build', '--wait'], app, devEnv);
});
afterAll(() => {
  exec('docker', ['compose', '-p', CI_PROJECT, 'down', '-v', '--rmi', 'local', '--remove-orphans'], app);
  exec('docker', ['compose', '-p', DEV_PROJECT, 'down', '-v', '--rmi', 'local', '--remove-orphans'], app, devEnv);
});

function occupy(port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve(server));
  });
}

describe('the developer\'s app stays up', () => {
  it('a CI run and a verify run each pass on port 3100, whatever the caller\'s shell sets, and leave the developer\'s containers and volume in place', async () => {
    const devContainers = containers(DEV_PROJECT);
    const devVolumes = volumes(DEV_PROJECT);
    expect(devContainers.length).toBe(2);
    expect(devVolumes.length).toBe(1);
    expect(await httpStatus(`http://localhost:${devEnv.APP_PORT}/api/health`)).toBe(200);

    const ci = exec('bash', ['scripts/ci.sh'], app, devShell);
    expect(ci.code, ci.out.slice(-3000)).toBe(0);
    expect(ci.out).toMatch(/CI passed: steps 0–\d+\./);
    const verify = exec(process.execPath, [cliMain, 'verify'], app, devShell);
    expect(verify.code, verify.out.slice(-3000)).toBe(0);

    expect(containers(DEV_PROJECT)).toEqual(devContainers);
    expect(volumes(DEV_PROJECT)).toEqual(devVolumes);
    expect(await httpStatus(`http://localhost:${devEnv.APP_PORT}/api/health`)).toBe(200);
    expect(containers(CI_PROJECT)).toEqual([]);
    expect(volumes(CI_PROJECT)).toEqual([]);
  });
});

describe('the CI port is taken', () => {
  it('CI fails at the step that starts the containers, the output names the port, and cleanup still runs', async () => {
    const holder = await occupy(3100);
    try {
      const r = exec('bash', ['scripts/ci.sh'], app);
      expect(r.code).not.toBe(0);
      expect(r.out).toContain('CI failed at up (exit');
      expect(r.out).toContain('3100');
      const steps = [...r.out.matchAll(/^== CI step \d+: .*\[([a-z0-9-]+)\]$/gm)].map((m) => m[1]);
      expect(steps.at(-2)).toBe('up');
      expect(steps.at(-1)).toBe('down');
      expect(containers(CI_PROJECT)).toEqual([]);
      expect(volumes(CI_PROJECT)).toEqual([]);
    } finally {
      await new Promise((resolve) => holder.close(resolve));
    }
  });
});
