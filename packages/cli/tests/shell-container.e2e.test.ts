// T037: the container run (quickstart V3, V4; FR-017–FR-019; SC-005). One image, healthy within 60 s
// of start, one published host port, data kept across a rebuilt image, a non-root user,
// digest-pinned images, and a clear failure when the database is unreachable at start.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate, httpStatus, ok, waitFor } from './e2e-helpers.ts';

const env = { APP_PORT: '43120' };
let shell: string;
const dc = (...args: string[]) => ok('docker', ['compose', ...args], shell, env);
const appId = () => dc('ps', '-a', '-q', 'app').trim();
const inspect = (format: string) => ok('docker', ['inspect', '-f', format, appId()], shell).trim();
const healthy = async () => inspect('{{.State.Health.Status}}') === 'healthy';

beforeAll(() => {
  shell = generate('acme-portal', freshScratch('container'));
  ok('pnpm', ['install', '--frozen-lockfile'], shell);
  dc('build');
});
afterAll(() => {
  exec('docker', ['compose', 'down', '-v', '--rmi', 'local', '--remove-orphans'], shell, env);
});

describe('container run (V3)', () => {
  it('starts and reports healthy within 60 s, with migrations applied', async () => {
    dc('up', '-d');
    const ms = await waitFor(healthy, 60_000, 'app container healthy');
    console.log(`SC-005: app container healthy ${ms} ms after "docker compose up -d" returned`);
    expect(await httpStatus(`http://localhost:${env.APP_PORT}/api/health`)).toBe(200);
    // Template version 2 ships one migration: the primitives' runtime tables (spec 004).
    expect(dc('logs', 'app')).toContain('Migrations: 1 applied, database up to date.');
  });

  it('serves the start page on the one published port', async () => {
    const res = await fetch(`http://localhost:${env.APP_PORT}/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<div id="root">');
    ok('pnpm', ['test:e2e'], shell, env);
  });

  it('publishes exactly one host port, for the app', () => {
    // {{.Ports}} reads like "0.0.0.0:43120->3000/tcp, [::]:43120->3000/tcp"; unpublished ports have no "->".
    const services = dc('ps', '--format', '{{.Service}}|{{.Ports}}')
      .trim()
      .split('\n')
      .map((line) => {
        const [service, ports = ''] = line.split('|');
        const published = [...ports.matchAll(/:(\d+)->\d+\/tcp/g)].map((m) => Number(m[1]));
        return { service, published: [...new Set(published)] };
      });
    expect(services.find((s) => s.service === 'db')?.published).toEqual([]);
    expect(services.find((s) => s.service === 'app')?.published).toEqual([Number(env.APP_PORT)]);
  });

  it('runs as a non-root user', () => {
    expect(inspect('{{.Config.User}}')).toBe('node');
    expect(dc('exec', '-T', 'app', 'id', '-u').trim()).not.toBe('0');
  });

  it('pins every image by digest', () => {
    const dockerfile = readFileSync(path.join(shell, 'Dockerfile'), 'utf8');
    expect(dockerfile).toMatch(/^FROM \S+@sha256:[0-9a-f]{64}$/m);
    const images = [...readFileSync(path.join(shell, 'compose.yaml'), 'utf8').matchAll(/image: (\S+)/g)].map((m) => m[1]);
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) expect(image).toMatch(/@sha256:[0-9a-f]{64}$/);
  });

  it('keeps data across a stop and a rebuilt image, and applies no new migration', async () => {
    dc('exec', '-T', 'db', 'psql', '-U', 'app', '-d', 'app', '-c', 'create table probe (x int); insert into probe values (42);');
    dc('down');
    dc('up', '-d', '--build');
    await waitFor(healthy, 60_000, 'app container healthy after restart');
    const value = dc('exec', '-T', 'db', 'psql', '-U', 'app', '-d', 'app', '-tAc', 'select x from probe;').trim();
    expect(value).toBe('42');
    expect(dc('logs', 'app')).toContain('Migrations: 0 applied, database up to date.');
  });
});

describe('database lost after start (spec 004, FR-015)', () => {
  it('GET /api/health answers 503 with the standard unavailable body', async () => {
    dc('stop', 'db');
    const res = await fetch(`http://localhost:${env.APP_PORT}/api/health`, { signal: AbortSignal.timeout(15_000) });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: { code: 'unavailable', message: 'The database is unavailable', retryable: true } });
  });
});

describe('database unreachable at start (V4)', () => {
  it('the app exits with a message naming DATABASE_URL and is not healthy', async () => {
    dc('stop', 'db');
    dc('restart', 'app');
    await waitFor(async () => inspect('{{.State.Status}}') === 'exited', 120_000, 'app container to exit');
    expect(inspect('{{.State.ExitCode}}')).not.toBe('0');
    expect(inspect('{{.State.Health.Status}}')).not.toBe('healthy');
    expect(dc('logs', 'app')).toContain('Cannot migrate the database at DATABASE_URL=postgres://app:***@db:5432/app');
  });
});
