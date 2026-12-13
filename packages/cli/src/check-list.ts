import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { CliError } from './new.ts';

// The app's check list, `joist.checks.json` (specs/005-architecture-checks-verify/data-model.md
// and contracts/check-list.md). The app's own runner and `joist verify` both read it.

export const LIST_FILE = 'joist.checks.json';
export const MIN_TEMPLATE_VERSION = 4;
export const FORMATS = ['tsc', 'eslint', 'vitest', 'playwright', 'findings', 'exit'] as const;
export type Format = (typeof FORMATS)[number];

export interface ToolDef {
  /** A short name for messages, for example "Docker with Compose v2". */
  title?: string;
  /** The command that prints the tool's version. */
  version: string[];
  /** An exact version ("12.8.1") or a minimum major version (">=24"). */
  requires?: string;
  /** A command that must exit 0 for the tool to be usable (for example a running daemon). */
  ready?: string[];
  /** How to install the tool, shown when it is missing or at the wrong version. */
  install?: string;
}

export interface RuleMapEntry {
  /** Matches findings whose code starts with this text. */
  code?: string;
  /** Matches findings whose message matches this regular expression. */
  message?: string;
  rule: string;
}

export interface ReportDef {
  format: Format;
  /** Arguments and environment that only verify adds; they must not change the exit status. */
  args?: string[];
  env?: Record<string, string>;
  /** The label of a finding that no ruleMap entry matches. */
  defaultRule?: string;
  ruleMap?: RuleMapEntry[];
  /** For `exit`: the file and message of the one finding a failure gives. */
  file?: string;
  message?: string;
}

export interface CheckDef {
  id: string;
  title: string;
  rules: string[];
  command: string[];
  cwd?: string;
  env?: Record<string, string>;
  needs?: string[];
  tools?: string[];
  timeoutSeconds?: number;
  always?: boolean;
  report?: ReportDef;
}

export interface NotBuilt {
  /** A rule number, or a label for a check outside the twelve rules (for example "locations"). */
  rule: string;
  part?: string;
  spec: string;
}

/** What the report says about a rule beyond its result. */
export interface RuleInfo {
  /** The part of the rule that the checks cover, when a later spec adds the rest ("type level"). */
  part?: string;
  /** A note shown in the rule's row (for example known gaps and the spec that closes them). */
  note?: string;
}

export interface CheckList {
  schema: 1;
  kind: 'app';
  profile: string;
  templateVersion: string;
  tools: Record<string, ToolDef>;
  checks: CheckDef[];
  notBuilt: NotBuilt[];
  ruleInfo?: Record<string, RuleInfo>;
}

export const RULE_NUMBERS: readonly string[] = Array.from({ length: 12 }, (_, i) => String(i + 1));

const invalid = (message: string) => new CliError('INVALID_CHECK_LIST', `${LIST_FILE}: ${message}`);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isTexts = (v: unknown): boolean => isRecord(v) && Object.values(v).every((x) => typeof x === 'string');
const optional = (v: unknown, test: (v: unknown) => boolean) => v === undefined || test(v);
const isText = (v: unknown) => typeof v === 'string';
const isPattern = (v: unknown) => {
  try {
    return typeof v === 'string' && new RegExp(v) !== null;
  } catch {
    return false;
  }
};
// An id names a file under .joist/tmp/; a folder stays inside the app.
const ID = /^[a-z0-9][a-z0-9-]*$/;
const insideApp = (v: unknown) => typeof v === 'string' && v !== '' && !path.isAbsolute(v) && !/^[A-Za-z]:/.test(v) && !v.split(/[\\/]/).includes('..');

function tooOld(found: string): CliError {
  return new CliError(
    'TEMPLATE_TOO_OLD',
    `This app was made from ${found}. joist verify needs template version ${MIN_TEMPLATE_VERSION} or newer; older apps are not upgraded in v1.`,
  );
}

/** Checks the shape and the rules of contracts/check-list.md; throws INVALID_CHECK_LIST. */
function validate(raw: unknown): CheckList {
  if (!isRecord(raw)) throw invalid('the file must hold one JSON object');
  if (raw.schema !== 1) throw invalid(`schema ${JSON.stringify(raw.schema)} is not supported; this toolkit reads schema 1`);
  if (!Array.isArray(raw.checks)) throw invalid('"checks" must be a list');
  if (!isRecord(raw.tools)) throw invalid('"tools" must be an object');
  if (!Array.isArray(raw.notBuilt)) throw invalid('"notBuilt" must be a list');
  if (raw.kind !== 'app') throw invalid(`kind ${JSON.stringify(raw.kind)} is not supported; this toolkit reads kind "app"`);
  if (typeof raw.profile !== 'string') throw invalid('"profile" must be text');
  if (typeof raw.templateVersion !== 'string') throw invalid('"templateVersion" must be text');

  for (const [name, tool] of Object.entries(raw.tools)) {
    if (!isRecord(tool) || !isStrings(tool.version) || tool.version.length === 0) throw invalid(`tool ${name} needs a "version" command`);
    if (tool.ready !== undefined && (!isStrings(tool.ready) || tool.ready.length === 0)) throw invalid(`tool ${name}: "ready" must be a command`);
    if (!optional(tool.title, isText) || !optional(tool.install, isText)) throw invalid(`tool ${name}: "title" and "install" must be text`);
    if (tool.requires !== undefined && !(typeof tool.requires === 'string' && /^(>=\d+|\d+(\.\d+)*)$/.test(tool.requires))) {
      throw invalid(`tool ${name}: "requires" must be an exact version or ">=<major>"`);
    }
  }

  const ids = new Set<string>();
  for (const check of raw.checks as unknown[]) {
    if (!isRecord(check) || typeof check.id !== 'string' || check.id === '') throw invalid('every check needs an "id"');
    const id = check.id;
    if (!ID.test(id)) throw invalid(`the id ${JSON.stringify(id)} may hold only lowercase letters, digits and "-"`);
    if (ids.has(id)) throw invalid(`the id ${id} is used twice`);
    if (typeof check.title !== 'string') throw invalid(`${id} needs a "title"`);
    if (!isStrings(check.rules)) throw invalid(`${id}: "rules" must be a list of rule numbers`);
    if (!isStrings(check.command) || check.command.length === 0) throw invalid(`${id} needs a "command" (an argument list)`);
    if (!optional(check.cwd, insideApp)) throw invalid(`${id}: "cwd" must be a folder inside the app, relative to its root`);
    if (!optional(check.env, isTexts)) throw invalid(`${id}: "env" must map names to text`);
    if (!optional(check.timeoutSeconds, (v) => typeof v === 'number' && Number.isFinite(v) && v > 0)) throw invalid(`${id}: "timeoutSeconds" must be a positive number`);
    if (!optional(check.always, (v) => typeof v === 'boolean')) throw invalid(`${id}: "always" must be true or false`);
    if (!optional(check.needs, Array.isArray) || !optional(check.tools, Array.isArray)) throw invalid(`${id}: "needs" and "tools" must be lists`);
    for (const need of (check.needs ?? []) as unknown[]) {
      if (typeof need !== 'string' || !ids.has(need)) throw invalid(`${id} needs ${String(need)}, which is not an earlier check`);
    }
    for (const tool of (check.tools ?? []) as unknown[]) {
      if (typeof tool !== 'string' || !(tool in raw.tools)) throw invalid(`${id} uses the tool ${String(tool)}, which "tools" does not define`);
    }
    if (check.report !== undefined) {
      if (!isRecord(check.report) || !(FORMATS as readonly unknown[]).includes(check.report.format)) {
        const format = isRecord(check.report) ? JSON.stringify(check.report.format) : 'none';
        throw invalid(`${id}: report format ${format} is not one of ${FORMATS.join(', ')}`);
      }
      const r = check.report;
      const fine =
        optional(r.args, isStrings) &&
        optional(r.env, isTexts) &&
        optional(r.defaultRule, isText) &&
        optional(r.file, isText) &&
        optional(r.message, isText) &&
        optional(r.ruleMap, (v) => Array.isArray(v) && v.every((m) => isRecord(m) && isText(m.rule) && optional(m.code, isText) && optional(m.message, isPattern)));
      if (!fine) throw invalid(`${id}: the report's "args" must be a list of text, "env" must map names to text, and "defaultRule", "file", "message" and "ruleMap" must hold text (a "ruleMap" message is a regular expression)`);
    }
    ids.add(id);
  }

  for (const entry of raw.notBuilt as unknown[]) {
    if (!isRecord(entry) || typeof entry.rule !== 'string' || typeof entry.spec !== 'string') throw invalid('every "notBuilt" entry needs a "rule" and a "spec"');
  }
  if (raw.ruleInfo !== undefined) {
    if (!isRecord(raw.ruleInfo)) throw invalid('"ruleInfo" must be an object');
    for (const [rule, info] of Object.entries(raw.ruleInfo)) {
      const fine = isRecord(info) && (info.part === undefined || typeof info.part === 'string') && (info.note === undefined || typeof info.note === 'string');
      if (!fine) throw invalid(`ruleInfo of rule ${rule} may hold a "part" and a "note" (text)`);
    }
  }
  const list = raw as unknown as CheckList;
  // FR-018: each of the twelve rules is covered by a check or listed as not built yet.
  const covered = new Set([...list.checks.flatMap((c) => c.rules), ...list.notBuilt.map((n) => n.rule)]);
  for (const rule of RULE_NUMBERS) {
    if (!covered.has(rule)) throw invalid(`rule ${rule} has neither a check nor a "not built yet" entry`);
  }
  return list;
}

/**
 * Finds and validates the check list of the app in `root`. Throws a target error (exit status 4):
 * NOT_A_TARGET, TEMPLATE_TOO_OLD or INVALID_CHECK_LIST.
 */
export function readCheckList(root: string): { list: CheckList; name: string } {
  const pkgFile = path.join(root, 'package.json');
  let pkg: { name?: unknown; scripts?: Record<string, unknown> } = {};
  if (existsSync(pkgFile)) {
    try {
      pkg = JSON.parse(readFileSync(pkgFile, 'utf8')) as typeof pkg;
    } catch {
      /* not a package: handled below as "not a target" or by the list's own checks */
    }
  }
  const file = path.join(root, LIST_FILE);
  if (!existsSync(file)) {
    // Every template version guarantees these three (specs/003-app-shell-workspace/contracts).
    const older = existsSync(path.join(root, 'scripts/ci.sh')) && typeof pkg.scripts?.['ci:local'] === 'string' && existsSync(path.join(root, 'vendor/design-system'));
    if (older) throw tooOld(`template version 1, 2 or 3 (it has no ${LIST_FILE})`);
    throw new CliError(
      'NOT_A_TARGET',
      `No ${LIST_FILE} in this folder. Run joist verify in the root folder of a Joistkit app made from template version ${MIN_TEMPLATE_VERSION} or newer.`,
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw invalid(`not valid JSON (${(err as Error).message})`);
  }
  if (isRecord(raw) && raw.schema === 1 && typeof raw.templateVersion === 'string' && !(Number(raw.templateVersion) >= MIN_TEMPLATE_VERSION)) {
    throw tooOld(`template version ${raw.templateVersion}`);
  }
  const list = validate(raw);
  return { list, name: typeof pkg.name === 'string' ? pkg.name : path.basename(root) };
}
