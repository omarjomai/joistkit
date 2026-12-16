#!/usr/bin/env node
// The joist CLI (specs/003-app-shell-workspace/contracts/cli-new.md and
// specs/005-architecture-checks-verify/contracts/cli-verify.md). Run it as
// `node <toolkit>/packages/cli/src/main.ts new <app> --profile web-business [--json]` from the folder
// where the app should be created, or as `node <toolkit>/packages/cli/src/main.ts verify [--json]`
// in the root folder of an app. Non-interactive: it never reads stdin.
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { validateAppName } from './app-name.ts';
import { CliError, createShell } from './new.ts';
import { PROFILE_IDS, templateDirFor as defaultTemplateDirFor } from './profiles.ts';

const USAGE = `Usage: joist new <app> --profile <profile> [--json]
       joist verify [--json]
       joist profiles [--json]

  new          create an app shell in a new folder
    <app>        folder and app name: lowercase letters, digits and single dashes
    --profile    the app profile; supported: ${PROFILE_IDS.join(', ')}
  verify       run every check of the app in this folder and write the evidence report
               (joist verify --help)
  profiles     list the profiles that new accepts, one per line
  --json       print exactly one JSON document to stdout
  --help       print this help
`;

export interface Io {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  /** Overridable for tests; defaults to the toolkit's own templates. */
  templateDirFor?: (profile: string) => string | undefined;
  /** For `verify`: aborting it interrupts the run, as Ctrl-C does. */
  signal?: AbortSignal;
}

const TOOLKIT_VERSION = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
).version;

export async function run(argv: string[], io: Io): Promise<number> {
  if (argv[0] === 'verify') {
    // Loaded only for this command: `joist new` starts no process and loads no code that can.
    const { verify } = await import('./verify.ts');
    return verify(argv.slice(1), { cwd: io.cwd, stdout: io.stdout, stderr: io.stderr, toolkitVersion: TOOLKIT_VERSION, ...(io.signal === undefined ? {} : { signal: io.signal }) });
  }
  const json = argv.includes('--json');
  // The command is known from the first argument even when parsing the rest fails.
  const command: string | null = argv[0] === 'new' || argv[0] === 'profiles' ? argv[0] : null;
  try {
    let parsed;
    try {
      parsed = parseArgs({
        args: argv,
        allowPositionals: true,
        strict: true,
        options: { profile: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean' } },
      });
    } catch (err) {
      throw new CliError('USAGE', `${(err as Error).message}\n\n${USAGE}`);
    }
    const { values, positionals } = parsed;
    if (values.help) {
      io.stdout(USAGE);
      return 0;
    }
    if (positionals[0] === 'profiles') {
      // specs/015-mcp-server/contracts/cli-profiles.md: reads nothing, writes nothing.
      if (positionals.length !== 1 || values.profile !== undefined) throw new CliError('USAGE', `joist profiles takes no arguments.\n\n${USAGE}`);
      io.stdout(json ? `${JSON.stringify({ ok: true, command, profiles: PROFILE_IDS })}\n` : PROFILE_IDS.map((id) => `${id}\n`).join(''));
      return 0;
    }
    if (positionals[0] !== 'new') {
      throw new CliError('USAGE', positionals.length ? `Unknown command: ${positionals[0]}\n\n${USAGE}` : USAGE);
    }
    if (positionals.length !== 2) throw new CliError('USAGE', `joist new takes exactly one <app>.\n\n${USAGE}`);
    const app = positionals[1] as string;

    const name = validateAppName(app);
    if (!name.ok) throw new CliError('INVALID_APP_NAME', `Invalid app name "${app}". ${name.rule}`, name.rule);
    if (values.profile === undefined) {
      throw new CliError('MISSING_PROFILE', `--profile is required. Supported: ${PROFILE_IDS.join(', ')}.`);
    }
    const templateDir = (io.templateDirFor ?? defaultTemplateDirFor)(values.profile);
    if (templateDir === undefined) {
      throw new CliError('UNKNOWN_PROFILE', `Unknown profile "${values.profile}". Supported: ${PROFILE_IDS.join(', ')}.`);
    }

    const result = await createShell({ app, cwd: io.cwd, templateDir });
    if (json) {
      io.stdout(
        JSON.stringify({
          ok: true,
          command,
          app,
          path: result.path,
          profile: values.profile,
          versions: { toolkit: TOOLKIT_VERSION, template: result.template.version, designSystem: result.template.designSystem },
          files: result.files,
        }) + '\n',
      );
    } else {
      io.stdout(`Created ${result.path}/ (${values.profile}, ${result.files.length} files). Next: see ${result.path}/README.md\n`);
    }
    return 0;
  } catch (err) {
    const error = err instanceof CliError ? err : new CliError('INTERNAL', (err as Error).message);
    if (json) {
      io.stdout(
        JSON.stringify({
          ok: false,
          command,
          error: { code: error.code, message: error.message, ...(error.rule === undefined ? {} : { rule: error.rule }) },
        }) + '\n',
      );
    } else {
      io.stderr(`joist: ${error.code}: ${error.message}\n`);
    }
    return error.exitCode;
  }
}

// Run only when executed directly (not when imported by tests). Compared by path rather than with
// import.meta.main, which needs Node 24.2 or newer.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // A wrapper (the MCP server, spec 015) may start the CLI with an IPC channel: the message
  // "interrupt", or the channel closing, interrupts the run as Ctrl-C does, on every system
  // (specs/015-mcp-server/contracts/cli-interrupt.md). A terminal has no channel; stdin stays unread.
  const interrupt = new AbortController();
  if (process.channel !== undefined) {
    process.on('message', (message) => {
      if (message === 'interrupt') interrupt.abort();
    });
    process.on('disconnect', () => interrupt.abort());
    process.channel.unref(); // never keeps the CLI running once its work is done
  }
  process.exitCode = await run(process.argv.slice(2), {
    cwd: process.cwd(),
    stdout: (s) => process.stdout.write(s),
    stderr: (s) => process.stderr.write(s),
    signal: interrupt.signal,
  });
}
