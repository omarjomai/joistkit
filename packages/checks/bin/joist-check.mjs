#!/usr/bin/env node
// joist-check <program> [args] [--report <file>]
// The check programs of @joistkit/checks, run from the root folder of a Joistkit app (spec 005,
// contracts/check-list.md). A program prints one line per finding, exits 0 when clean, 1 when a
// finding fails and 2 when it could not run. With --report <file> it also writes the common
// findings file, which `joist verify` reads.
import path from 'node:path';
import { writeFindingsFile } from '../lib/findings-file.mjs';

const PROGRAMS = ['app-loads', 'boundaries', 'duplication', 'security', 'silencing'];
const USAGE = `Usage: joist-check <program> [args] [--report <file>]

Programs: ${PROGRAMS.join(', ')}
Run it in the root folder of the app. Exit status: 0 clean, 1 a finding fails, 2 could not run.
`;

const argv = process.argv.slice(2);
const at = argv.indexOf('--report');
const report = at >= 0 ? argv[at + 1] : undefined;
const rest = at >= 0 ? [...argv.slice(0, at), ...argv.slice(at + 2)] : argv;
const [program, ...args] = rest;

if (program === undefined || !PROGRAMS.includes(program) || (at >= 0 && report === undefined)) {
  process.stderr.write(USAGE);
  process.exit(2);
}

const root = process.cwd();
let result;
try {
  const { check } = await import(`../lib/${program}.mjs`);
  result = await check({ root, args });
} catch (err) {
  result = { findings: [], error: `joist-check ${program} could not run: ${err instanceof Error ? err.message : String(err)}` };
}

const file = report === undefined ? undefined : path.resolve(root, report);
const written = writeFindingsFile(file, result);
for (const f of written.findings) {
  const label = /^\d+$/.test(f.rule) ? `rule ${f.rule}` : f.rule;
  process.stdout.write(`${f.failing ? '' : 'note: '}${label}  ${f.file}:${f.line}  ${f.message}\n`);
}
if (written.error !== undefined) {
  process.stderr.write(`${written.error}\n`);
  process.exit(2);
}
const failing = written.findings.filter((f) => f.failing).length;
process.stdout.write(failing === 0 ? `joist-check ${program}: clean\n` : `joist-check ${program}: ${failing} finding(s)\n`);
process.exit(failing === 0 ? 0 : 1);
