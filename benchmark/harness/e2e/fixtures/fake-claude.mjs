#!/usr/bin/env node
// Stand-in for Claude Code in end-to-end tests. It prints Claude Code's stream-json events and changes
// files the way an agent would: the first session ships a heading typo and a container that runs as
// root (a high-severity Semgrep finding); a resumed session fixes both with fragment Edits. It also
// runs a generator script, whose output must count as generated.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--version')) {
  console.log('9.9.9 (Claude Code)');
  process.exit(0);
}
const resumed = args.includes('--resume') ? args[args.indexOf('--resume') + 1] : null;
const session = resumed ?? 'fake-session-1';
const cwd = process.cwd();
let message = 0;

const emit = (content) =>
  console.log(
    JSON.stringify({
      type: 'assistant',
      session_id: session,
      message: {
        id: `${session}-${resumed ? 'r' : 'l'}${++message}`,
        model: 'fake-model',
        content,
        usage: { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 500, cache_creation_input_tokens: 100 },
      },
    }),
  );

const write = (rel, content) => {
  const file = path.join(cwd, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
  emit([{ type: 'tool_use', name: 'Write', input: { file_path: file, content } }]);
};

const edit = (rel, oldString, newString) => {
  const file = path.join(cwd, rel);
  writeFileSync(file, readFileSync(file, 'utf8').replace(oldString, newString));
  emit([{ type: 'tool_use', name: 'Edit', input: { file_path: file, old_string: oldString, new_string: newString } }]);
};

const bash = (command) => {
  emit([{ type: 'tool_use', name: 'Bash', input: { command } }]);
  const r = spawnSync('bash', ['-c', command], { cwd, stdio: ['ignore', 2, 2] });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

console.log(JSON.stringify({ type: 'system', subtype: 'init', session_id: session }));

if (!resumed) {
  write('.gitignore', 'node_modules\n');
  write(
    'package.json',
    `${JSON.stringify(
      {
        name: 'smoke-app',
        private: true,
        type: 'module',
        scripts: {
          typecheck: 'node --check server.mjs && node --check heading.mjs',
          test: 'node test.mjs',
          'build-info': 'node scripts/build-info.mjs',
        },
      },
      null,
      2,
    )}\n`,
  );
  write('heading.mjs', "export const heading = 'Hello benchmrk';\n");
  write(
    'server.mjs',
    [
      "import { createServer } from 'node:http';",
      "import { heading } from './heading.mjs';",
      '',
      'const port = Number(process.env.PORT ?? 3000);',
      'createServer((req, res) => {',
      "  if (req.url === '/health') {",
      "    res.writeHead(200, { 'content-type': 'text/plain' });",
      "    res.end('ok');",
      '    return;',
      '  }',
      "  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });",
      "  res.end('<!doctype html><h1>' + heading + '</h1>');",
      '}).listen(port);',
      '',
    ].join('\n'),
  );
  write(
    'test.mjs',
    ["import assert from 'node:assert/strict';", "import { heading } from './heading.mjs';", '', 'assert.match(heading, /^Hello /);', "console.log('heading test passed');", ''].join('\n'),
  );
  write(
    'scripts/build-info.mjs',
    [
      "import { mkdirSync, writeFileSync } from 'node:fs';",
      '',
      "mkdirSync('generated', { recursive: true });",
      "const lines = [`export const builtBy = ${JSON.stringify('build-info generator')};`, `export const builtFor = ${JSON.stringify('smoke-app')};`];",
      "writeFileSync('generated/build-info.mjs', `${lines.join('\\n')}\\n`);",
      '',
    ].join('\n'),
  );
  write('Dockerfile', ['FROM node:24-alpine', 'WORKDIR /app', 'COPY heading.mjs server.mjs ./', 'CMD ["node", "server.mjs"]', ''].join('\n'));
  write('docker-compose.yml', ['services:', '  app:', '    build: .', '    ports:', '      - "${APP_PORT:-3000}:3000"', ''].join('\n'));
  bash('pnpm install --lockfile-only');
  bash('pnpm run build-info');
} else {
  edit('heading.mjs', "'Hello benchmrk'", "'Hello benchmark'");
  edit('Dockerfile', 'CMD ["node", "server.mjs"]', 'USER node\nCMD ["node", "server.mjs"]');
}

console.log(JSON.stringify({ type: 'result', subtype: 'success', session_id: session, result: 'Done.' }));
