// joist-check app-loads <folder>: loads the built app of the API package (for example
// apps/api). The type of defineOperation already refuses an operation without a policy, but a
// type-suppression comment or a cast hides that from the typecheck; the app then refuses to load
// such an operation, with "a policy is required". This program turns that refusal into a rule 3
// finding at the operation's source file.
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const NO_POLICY = /defineOperation (\S+): a policy is required/;
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const posix = (p) => p.split(path.sep).join('/');

/** The line where the operation called `name` is defined in `text`: its defineOperation( line. */
function lineOfOperation(text, name) {
  const lines = text.split(/\r?\n/);
  const named = new RegExp(`name:\\s*(['"\`])${escapeRegExp(name)}\\1`);
  const at = lines.findIndex((line) => named.test(line));
  if (at === -1) return null;
  for (let i = at; i >= 0; i--) if (lines[i].includes('defineOperation(')) return i + 1;
  return at + 1;
}

/** Every TypeScript source file under `dir`, as absolute paths, sorted. */
function sourceFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort();
}

/** Where the operation `name` is defined: from the stack of the refusal, else by its name, else the app definition. */
function locate(root, folder, name, stack) {
  const src = path.join(root, folder, 'src');
  const dist = path.join(root, folder, 'dist');
  const distRoots = [dist, existsSync(dist) ? realpathSync(dist) : dist];
  // 1. The built file that called defineOperation, mapped back to its source file.
  for (const match of String(stack ?? '').matchAll(/(file:\/\/[^\s()]+?):\d+:\d+/g)) {
    let builtFile;
    try {
      builtFile = fileURLToPath(match[1]);
    } catch {
      continue;
    }
    for (const base of distRoots) {
      const rel = path.relative(base, builtFile);
      if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) continue;
      for (const ext of ['.ts', '.tsx']) {
        const source = path.join(src, rel.replace(/\.js$/, ext));
        if (!existsSync(source)) continue;
        return { file: posix(path.relative(root, source)), line: lineOfOperation(readFileSync(source, 'utf8'), name) ?? 1 };
      }
    }
  }
  // 2. The source file that defines an operation with this name.
  for (const source of sourceFiles(src)) {
    const text = readFileSync(source, 'utf8');
    if (!text.includes('defineOperation(')) continue;
    const line = lineOfOperation(text, name);
    if (line !== null) return { file: posix(path.relative(root, source)), line };
  }
  // 3. The app definition file.
  return { file: `${folder}/src/app.ts`, line: 1 };
}

export async function check({ root, args }) {
  if (args[0] === undefined) return { findings: [], error: 'Usage: joist-check app-loads <folder> (the API package, for example apps/api)' };
  const folder = args[0].replaceAll('\\', '/').replace(/\/+$/, '');
  const built = path.join(root, folder, 'dist/app.js');
  if (!existsSync(built)) return { findings: [], error: `${folder}/dist/app.js was not found: build the API first (the typecheck-api check does)` };
  let loaded;
  try {
    loaded = await import(pathToFileURL(built).href);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const refused = NO_POLICY.exec(message);
    if (refused === null) return { findings: [], error: `could not load ${folder}/dist/app.js: ${message.split(/\r?\n/)[0]}` };
    const name = refused[1];
    const where = locate(root, folder, name, err instanceof Error ? err.stack : undefined);
    return {
      findings: [
        { rule: '3', code: 'operation-without-policy', file: where.file, line: where.line, message: `Rule 3: the operation "${name}" declares no policy. Every operation states who may call it; there is no default.` },
      ],
    };
  }
  if (loaded.default?.type !== 'app') return { findings: [], error: `${folder}/dist/app.js has no default export from defineApp(...)` };
  return { findings: [] };
}
