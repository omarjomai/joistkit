// Input and output schemas of the four tools (specs/015-mcp-server/contracts/tools.md). The output
// schemas follow the CLI contracts: specs/003-app-shell-workspace/contracts/cli-new.md,
// specs/005-architecture-checks-verify/contracts/evidence-report.md and cli-verify.md, and
// specs/015-mcp-server/contracts/cli-profiles.md. Tests check real CLI output against them (SC-003),
// so a contract change fails a test here.

type Schema = Record<string, unknown>;

const str: Schema = { type: 'string' };
const int: Schema = { type: 'integer' };
const strings: Schema = { type: 'array', items: str };
/** An object whose fields are exactly these (the optional ones may be left out). */
const object = (properties: Record<string, Schema>, optional: string[] = []): Schema => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((key) => !optional.includes(key)),
  additionalProperties: false,
});

/** The error document of the CLI and of the server (`command` is null only for a CLI call without a command). */
const errorDoc = object({
  ok: { const: false },
  command: { type: ['string', 'null'] },
  error: object({ code: str, message: str, rule: str }, ['rule']),
});
const either = (success: Schema): Schema => ({ type: 'object', oneOf: [success, errorDoc] });

const finding = object({ rule: str, code: str, file: str, line: int, column: int, message: str }, ['column']);

/** `joist-verify-report/1` (evidence-report.md). */
const report = object({
  schema: { const: 'joist-verify-report/1' },
  command: { const: 'verify' },
  ok: { type: 'boolean' },
  result: { enum: ['passed', 'failed'] },
  target: object({ kind: str, name: str, profile: str }),
  versions: object({ toolkit: str, template: str, checkList: int, tools: { type: 'object', additionalProperties: { type: ['string', 'null'] } } }),
  fingerprint: object({ algorithm: { const: 'sha256-list' }, files: int, sha256: str, unchangedDuringRun: { type: 'boolean' } }),
  summary: object({ passed: int, failed: int, couldNotRun: int, notBuilt: int, findings: int, notes: int }),
  rules: {
    type: 'array',
    items: object({ rule: str, part: str, result: { enum: ['passed', 'failed', 'could-not-run', 'not-built'] }, checks: strings, spec: str, note: str }, ['part', 'spec', 'note']),
  },
  checks: {
    type: 'array',
    items: object(
      {
        id: str,
        title: str,
        rules: strings,
        command: str,
        cwd: str,
        exitStatus: { type: ['integer', 'null'] },
        result: { enum: ['passed', 'failed', 'could-not-run'] },
        reason: str,
        findings: { type: 'array', items: finding },
        notes: { type: 'array', items: finding },
      },
      ['reason'],
    ),
  },
  run: object({
    startedAt: str,
    durationMs: int,
    platform: str,
    checks: { type: 'object', additionalProperties: object({ durationMs: int, outputTail: str }, ['outputTail']) },
  }),
});

export const OUTPUT = {
  list_profiles: either(object({ ok: { const: true }, command: { const: 'profiles' }, profiles: strings })),
  read_report: either(report),
  verify: either(report),
  new: either(
    object({
      ok: { const: true },
      command: { const: 'new' },
      app: str,
      path: str,
      profile: str,
      versions: object({ toolkit: str, template: str, designSystem: str }),
      files: strings,
    }),
  ),
};

const APP = {
  type: 'string',
  description: 'The app root folder: absolute, or relative to the first workspace root. Default: the first workspace root.',
};

export const INPUT = {
  list_profiles: object({}),
  read_report: object({ app: APP }, ['app']),
  verify: object({ app: APP }, ['app']),
  new: object(
    {
      name: { type: 'string', description: 'The app name and folder name: lowercase letters, digits and single dashes (the CLI checks it).' },
      profile: { type: 'string', description: 'A profile id from list_profiles.' },
      directory: { type: 'string', description: 'The folder to create the app in: absolute, or relative to the first workspace root. Default: the first workspace root.' },
    },
    ['directory'],
  ),
};

/** Checks tool arguments against a flat input schema of string fields; returns the problem or undefined. */
export function argumentProblem(schema: Schema, args: unknown): string | undefined {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) return 'arguments must be an object';
  const properties = schema.properties as Record<string, Schema>;
  for (const key of Object.keys(args)) if (!Object.hasOwn(properties, key)) return `unknown argument "${key}"`;
  for (const key of schema.required as string[]) if (!(key in args)) return `missing argument "${key}"`;
  for (const [key, value] of Object.entries(args)) if (typeof value !== 'string') return `argument "${key}" must be a string`;
  return undefined;
}
