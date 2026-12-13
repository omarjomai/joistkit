import { lstat, mkdir, readFile, readdir, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { appTitle } from './app-name.ts';

// `joist new`: validate, copy the template into a sibling temporary folder, substitute the app
// name, then rename in one step (specs/003-app-shell-workspace/contracts/cli-new.md, research R6).

export type ErrorCode =
  | 'USAGE'
  | 'MISSING_PROFILE'
  | 'INVALID_APP_NAME'
  | 'UNKNOWN_PROFILE'
  | 'TARGET_NOT_EMPTY'
  | 'TARGET_NOT_WRITABLE'
  | 'NOT_A_TARGET'
  | 'TEMPLATE_TOO_OLD'
  | 'INVALID_CHECK_LIST'
  | 'INTERRUPTED'
  | 'INTERNAL';

const EXIT: Record<ErrorCode, number> = {
  USAGE: 2,
  MISSING_PROFILE: 2,
  INVALID_APP_NAME: 3,
  UNKNOWN_PROFILE: 3,
  TARGET_NOT_EMPTY: 4,
  TARGET_NOT_WRITABLE: 4,
  // `joist verify` (specs/005-architecture-checks-verify/contracts/cli-verify.md): three target
  // errors, and status 5 for a run that was interrupted (also used when a check failed).
  NOT_A_TARGET: 4,
  TEMPLATE_TOO_OLD: 4,
  INVALID_CHECK_LIST: 4,
  INTERRUPTED: 5,
  INTERNAL: 1,
};

export class CliError extends Error {
  readonly code: ErrorCode;
  readonly rule: string | undefined;
  constructor(code: ErrorCode, message: string, rule?: string) {
    super(message);
    this.code = code;
    this.rule = rule;
  }
  get exitCode(): number {
    return EXIT[this.code];
  }
}

interface TemplateManifest {
  version: string;
  substitute: string[];
  designSystem: string;
}

export interface ShellResult {
  path: string;
  files: string[];
  template: TemplateManifest;
}

export interface CreateOptions {
  app: string;
  cwd: string;
  templateDir: string;
  /** Test seam: called after each file is written (research R6, failure injection in new.test.ts). */
  onFileWritten?: (relativePath: string) => void;
}

const MANIFEST = 'template.json';

/** The manifest, and the files it says the template has on disk but never copies ("leaveOut"). */
async function readManifest(templateDir: string): Promise<{ template: TemplateManifest; leaveOut: string[] }> {
  const raw = JSON.parse(await readFile(path.join(templateDir, MANIFEST), 'utf8')) as Partial<TemplateManifest> & { leaveOut?: unknown };
  const leaveOut = raw.leaveOut ?? [];
  if (
    typeof raw.version !== 'string' ||
    typeof raw.designSystem !== 'string' ||
    !Array.isArray(raw.substitute) ||
    !Array.isArray(leaveOut) ||
    !leaveOut.every((p) => typeof p === 'string')
  ) {
    throw new CliError('INTERNAL', `Invalid ${MANIFEST} in ${templateDir}`);
  }
  return { template: { version: raw.version, designSystem: raw.designSystem, substitute: raw.substitute }, leaveOut: leaveOut as string[] };
}

export async function readTemplateManifest(templateDir: string): Promise<TemplateManifest> {
  return (await readManifest(templateDir)).template;
}

/** Every template file as a POSIX relative path, sorted by code unit; the manifest and the files
 *  it leaves out are not listed (a left-out file may exist on disk, e.g. a downloaded rule set). */
async function listFiles(root: string, leaveOut: readonly string[]): Promise<string[]> {
  const skip = new Set([MANIFEST, ...leaveOut]);
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
    .filter((p) => !skip.has(p))
    .sort();
}

async function checkTarget(target: string): Promise<'absent' | 'empty'> {
  let stat;
  try {
    stat = await lstat(target);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return 'absent';
    throw err;
  }
  if (!stat.isDirectory() || (await readdir(target)).length > 0) {
    throw new CliError('TARGET_NOT_EMPTY', `${path.basename(target)} already exists and is not an empty folder.`);
  }
  return 'empty';
}

/** Text files get LF line endings; a file with a NUL byte is binary and copied as is. */
function render(content: Buffer, substitute: boolean, app: string): Buffer {
  if (content.includes(0)) return content;
  let text = content.toString('utf8').replace(/\r\n/g, '\n');
  if (substitute) text = text.replaceAll('__APP_NAME__', app).replaceAll('__APP_TITLE__', appTitle(app));
  return Buffer.from(text, 'utf8');
}

export async function createShell(opts: CreateOptions): Promise<ShellResult> {
  const { app, cwd, templateDir } = opts;
  const { template, leaveOut } = await readManifest(templateDir);
  const files = await listFiles(templateDir, leaveOut);
  const substitute = new Set(template.substitute);
  for (const listed of substitute) {
    if (!files.includes(listed)) throw new CliError('INTERNAL', `${MANIFEST} lists ${listed}, which the template does not have.`);
  }

  const target = path.join(cwd, app);
  const state = await checkTarget(target);
  const tmp = path.join(cwd, `.${app}.joist-tmp-${process.pid}`);

  const cleanup = () => rm(tmp, { recursive: true, force: true });
  const onSignal = (signal: NodeJS.Signals) => {
    void cleanup().finally(() => process.exit(signal === 'SIGINT' ? 130 : 143));
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  try {
    try {
      await mkdir(tmp);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
        throw new CliError('TARGET_NOT_WRITABLE', `Cannot write in ${cwd} (${code}).`);
      }
      throw err;
    }
    for (const rel of files) {
      const content = await readFile(path.join(templateDir, rel));
      const out = path.join(tmp, ...rel.split('/'));
      await mkdir(path.dirname(out), { recursive: true });
      await writeFile(out, render(content, substitute.has(rel), app));
      opts.onFileWritten?.(rel);
    }
    if (state === 'empty') await rmdir(target);
    await rename(tmp, target);
  } catch (err) {
    await cleanup();
    if (err instanceof CliError) throw err;
    throw new CliError('INTERNAL', `Could not create ${app}: ${(err as Error).message}`);
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
  return { path: app, files, template };
}
