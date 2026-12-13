#!/usr/bin/env node
// Runs the checks of joist.checks.json, this app's one list of checks. CI (scripts/ci.sh), the
// root scripts (pnpm typecheck, pnpm lint, pnpm test) and `joist verify` all use that list, so
// each command exists once. Standard library only: nothing has to be installed to start it.
//
//   node scripts/checks.mjs           every entry in order; stops at the first failure, then still
//                                     runs the "always" entries (they stop the containers)
//   node scripts/checks.mjs <id>...   only these entries, in list order; nothing else is added
//   node scripts/checks.mjs --list    prints id, folder and command of every entry; runs nothing
//
// Ctrl-C (or a termination signal) stops the run after the running entry, then still runs the
// "always" entries, so the CI containers and their volume are removed; the exit status is 130.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(readFileSync(path.join(root, 'joist.checks.json'), 'utf8'));
const args = process.argv.slice(2);
const windows = process.platform === 'win32';

// Written synchronously, so the lines stay in order with the output of the commands.
const print = (text) => writeSync(1, `${text}\n`);
const printError = (text) => writeSync(2, `${text}\n`);
const plain = (arg) => /^[A-Za-z0-9_@%+=:,./!{}-]+$/.test(arg);
/** A command as one readable line (the same text on every operating system). */
const show = (argv) => argv.map((arg) => (plain(arg) ? arg : `"${arg.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`)).join(' ');
// On Windows, pnpm and other tools are .cmd files that only a shell can start.
const windowsLine = (argv) => argv.map((arg) => (plain(arg) ? arg : `"${arg.replaceAll('"', '\\"')}"`)).join(' ');
const start = (argv, options) => (windows ? spawnSync(windowsLine(argv), { shell: true, ...options }) : spawnSync(argv[0], argv.slice(1), options));

if (args.includes('--list')) {
  for (const check of list.checks) print(`${check.id}\t${check.cwd ?? '.'}\t${show(check.command)}`);
  process.exit(0);
}
const unknown = args.filter((arg) => arg.startsWith('-') || !list.checks.some((check) => check.id === arg));
if (unknown.length > 0) {
  printError(`Usage: node scripts/checks.mjs [--list] [<id>...]\nUnknown: ${unknown.join(', ')}\nIds: ${list.checks.map((check) => check.id).join(', ')}`);
  process.exit(2);
}

const full = args.length === 0;
const steps = list.checks.map((check, index) => ({ check, number: index + 1 })).filter((step) => full || args.includes(step.check.id));

/** Why a tool cannot be used, or null. */
function toolProblem(name, tool) {
  const title = tool.title ?? [name, tool.requires].filter(Boolean).join(' ');
  const hint = tool.install ? `; ${tool.install}` : '';
  const version = start(tool.version, { cwd: root, encoding: 'utf8' });
  if (version.error?.code === 'ENOENT') return `${title} is required (${tool.version[0]} not found)${hint}`;
  if (version.error || version.status !== 0) return `${title} is required (${show(tool.version)} failed)${hint}`;
  const found = /\d+\.\d+\.\d+[\w.-]*/.exec(version.stdout)?.[0] ?? /\d+(\.\d+)*/.exec(version.stdout)?.[0];
  if (tool.requires !== undefined) {
    const minimum = /^>=(\d+)$/.exec(tool.requires);
    const fine = found !== undefined && (minimum ? Number(found.split('.')[0]) >= Number(minimum[1]) : found === tool.requires);
    if (!fine) return `${title} is required (found ${found ?? 'no version'})${hint}`;
  }
  if (tool.ready !== undefined && start(tool.ready, { cwd: root, stdio: 'ignore' }).status !== 0) {
    return `${title} is required (${show(tool.ready)} failed)${hint}`;
  }
  return null;
}

function run(step) {
  print(`\n== CI step ${step.number}: ${step.check.title} [${step.check.id}]`);
  const result = start(step.check.command, { cwd: path.join(root, step.check.cwd ?? '.'), env: { ...process.env, ...step.check.env }, stdio: 'inherit' });
  // The signal handler below runs only once this synchronous call has returned, so a command that
  // Ctrl-C ended is also recognised by its signal.
  if (result.signal === 'SIGINT' || result.signal === 'SIGTERM') interrupted = true;
  return result.error ? 127 : (result.status ?? 1);
}

// The running command gets Ctrl-C from the terminal itself; this process only notes it, so that
// it is not killed before the "always" entries have run.
let interrupted = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    interrupted = true;
  });
}

// Preflight: the tools that the entries of this run name.
let failed = null;
for (const name of new Set(steps.flatMap((step) => step.check.tools ?? []))) {
  const problem = toolProblem(name, list.tools[name]);
  if (problem !== null) {
    printError(`CI preflight failed: ${problem}`);
    failed = { id: 'preflight', code: 1 };
    break;
  }
}

if (interrupted && failed === null) failed = { id: 'preflight', code: 130, interrupted: true };
for (const step of failed ? [] : steps.filter((s) => !s.check.always)) {
  const code = run(step);
  if (interrupted) {
    failed = { id: step.check.id, code: 130, interrupted: true };
    break;
  }
  if (code !== 0) {
    failed = { id: step.check.id, code };
    break;
  }
}
for (const step of steps.filter((s) => s.check.always)) {
  const code = run(step);
  if (code !== 0 && failed === null) failed = { id: step.check.id, code };
}

if (failed?.interrupted) {
  printError(`\n${full ? 'CI interrupted' : 'Interrupted'} at ${failed.id}.`);
  process.exit(130);
}
if (failed !== null) {
  printError(`\n${full ? 'CI failed' : 'Failed'} at ${failed.id} (exit ${failed.code}).`);
  process.exit(1);
}
if (full) print(`\nCI passed: steps 0–${list.checks.length}.`);
