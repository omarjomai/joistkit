// Builds a throwaway benchmark kit for end-to-end tests: the real frozen configs (Mailpit pinned in
// config/images.json), the SMOKE task with request-only acceptance checks, and agent configs that
// launch the stand-in agent.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FAKE_AGENT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'fake-claude.mjs');

const COPIED = [
  'config/ignore.json',
  'config/images.json',
  'config/jscpd.json',
  'config/semgrep-rules.yml',
  'playwright.config.ts',
  'stack-profile.md',
  'review-checklist.md',
  'tasks/SMOKE/contract.md',
];

// Request-only checks: no browser download needed, same black-box contract as the real SMOKE task.
const ACCEPTANCE = `import { expect, test } from '@playwright/test';

test('AC1 home page shows the heading', async ({ request }) => {
  expect(await (await request.get('/')).text()).toContain('<h1>Hello benchmark</h1>');
});

test('AC2 health endpoint answers 200', async ({ request }) => {
  expect((await request.get('/health')).status()).toBe(200);
});
`;

export interface TestKit {
  root: string;
  work: string;
}

export function createTestKit(label: string): TestKit {
  const root = mkdtempSync(path.join(os.tmpdir(), `bench-e2e-${label}-kit-`));
  const work = mkdtempSync(path.join(os.tmpdir(), `bench-e2e-${label}-work-`));
  for (const rel of COPIED) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    copyFileSync(path.join(KIT, rel), path.join(root, rel));
  }
  symlinkSync(path.join(KIT, 'node_modules'), path.join(root, 'node_modules'), 'dir');
  mkdirSync(path.join(root, 'tasks', 'SMOKE', 'acceptance'), { recursive: true });
  writeFileSync(path.join(root, 'tasks', 'SMOKE', 'acceptance', 'smoke.spec.ts'), ACCEPTANCE);

  const agent = (name: string, configHomeEnv: string) => ({
    agent: name,
    user: `bench-${name}`,
    version: '9.9.9',
    model: 'fake-model',
    command: process.execPath,
    versionArgs: [FAKE_AGENT, '--version'],
    launchArgs: [FAKE_AGENT, '--prompt', '{prompt}'],
    resumeArgs: [FAKE_AGENT, '--resume', '{sessionId}', '--prompt', '{message}'],
    configHomeEnv,
    env: {},
    secretEnv: [],
    settings: { note: 'end-to-end test stand-in agent' },
  });
  mkdirSync(path.join(root, 'config', 'agents'), { recursive: true });
  writeFileSync(path.join(root, 'config', 'agents', 'claude-code.json'), JSON.stringify(agent('claude-code', 'CLAUDE_CONFIG_DIR'), null, 2));
  writeFileSync(path.join(root, 'config', 'agents', 'codex.json'), JSON.stringify(agent('codex', 'CODEX_HOME'), null, 2));
  writeFileSync(
    path.join(root, 'config', 'prices.json'),
    JSON.stringify({
      currency: 'USD',
      unit: 'per million tokens',
      source: 'end-to-end test',
      date: '2026-10-18',
      models: { 'fake-model': { inputPerMTok: 3, outputPerMTok: 15, cacheReadPerMTok: 0.3, cacheWritePerMTok: 3.75 } },
    }),
  );
  return { root, work };
}

/** Throws with a clear message when the machine cannot run the end-to-end tests. */
export function requireE2eHost(): void {
  if (process.platform !== 'linux') throw new Error('End-to-end tests run inside WSL2/Linux only');
  for (const [cmd, args] of [['docker', ['info']], ['semgrep', ['--version']], ['pnpm', ['--version']], ['git', ['--version']]] as const) {
    try {
      execFileSync(cmd, [...args], { stdio: 'ignore' });
    } catch {
      throw new Error(`End-to-end tests need "${cmd}" on PATH`);
    }
  }
}
