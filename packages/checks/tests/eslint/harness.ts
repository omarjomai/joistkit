// Shared by the `arch` lint rule tests (spec 005, T031). A text is linted as a file of an app, by
// its path from the app root, with the plugin's recommended config, as an app's eslint.config.js
// applies it. Cases come from the research prototype's probe matrices
// (specs/005-architecture-checks-verify/prototypes/lint-plugin/probes/).
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { expect, it } from 'vitest';
import plugin from '../../eslint/index.js';

export const SCRIPTS = '**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}';
const parser: Linter.Config = { files: [SCRIPTS], languageOptions: { parser: tseslint.parser } };

/** The plugin's recommended config list. A missing or empty list fails the test that asks for it. */
export function recommended(): Linter.Config[] {
  const list = plugin.configs.recommended;
  if (!list || list.length === 0) throw new Error('the plugin exports no recommended config');
  return list;
}

/** An ESLint with the TypeScript parser, then `before`, the recommended list, and `after`. */
export function createEslint(options: { before?: Linter.Config[]; after?: Linter.Config[]; cwd?: string } = {}): ESLint {
  const overrideConfig = [parser, ...(options.before ?? []), ...recommended(), ...(options.after ?? [])];
  return new ESLint({ ...(options.cwd ? { cwd: options.cwd } : {}), overrideConfigFile: true, overrideConfig });
}

let shared: ESLint | undefined;

/** The error findings of `code` linted as the app file `file`, in ESLint's order. A parse error is one of them. */
async function lint(file: string, code: string, eslint?: ESLint): Promise<Linter.LintMessage[]> {
  const [result] = await (eslint ?? (shared ??= createEslint())).lintText(code, { filePath: file });
  if (!result) throw new Error(`${file} was not linted`);
  const ignored = result.messages.find((m) => m.ruleId === null && m.message.startsWith('File ignored'));
  if (ignored) throw new Error(`${file}: ${ignored.message}`);
  return result.messages.filter((m) => m.severity === 2);
}

/** Error findings as "ruleId@line". A parse error has no rule id; it shows as "fatal@line", so it never passes for "no finding". */
export const errors = async (file: string, code: string, eslint?: ESLint): Promise<string[]> => (await lint(file, code, eslint)).map((m) => `${m.ruleId ?? 'fatal'}@${m.line}`);

/** The message texts of the error findings. */
export const messages = async (file: string, code: string): Promise<string[]> => (await lint(file, code)).map((m) => m.message);

/** [title, file from the app root, code, expected error findings]. */
export type Case = [title: string, file: string, code: string, expected: string[]];

export function eachCase(cases: Case[], eslint?: () => ESLint): void {
  it.each(cases)('%s', async (_title, file, code, expected) => {
    expect(await errors(file, code, eslint?.())).toEqual(expected);
  });
}

// The other tools' ignore markers, spelled in pieces: no toolkit file holds one as plain text.
export const DUP_MARKER = `${['js', 'cpd'].join('')}:ignore`;
export const SCAN_MARKER = ['no', 'sem'].join('');
