// joist-check boundaries: the import rules of the app (architecture rules 1, 5, 6 and 7), from
// its .dependency-cruiser.cjs. dependency-cruiser cannot both write its full JSON report and exit
// non-zero only for a real violation, and it reports no line numbers, so this program runs it
// once, looks each import up in the importing file, and returns findings.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const CONFIG = '.dependency-cruiser.cjs';
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The first line of `source` that holds the import as it is written (core modules with or without "node:"). */
function lineOfImport(source, specifier) {
  if (source === undefined) return 1;
  const bare = specifier.replace(/^node:/, '');
  const quoted = new RegExp(`(['"\`])(node:)?${escapeRegExp(bare)}\\1`);
  const index = source.split(/\r?\n/).findIndex((line) => quoted.test(line));
  return index === -1 ? 1 : index + 1;
}

/** Turns a dependency-cruiser JSON report into findings. `readSource(file)` returns a file's text or undefined. */
export function findingsFromReport(report, readSource) {
  const summary = report?.summary;
  if (summary === undefined || !Array.isArray(summary.violations) || !Array.isArray(report.modules)) {
    return { findings: [], error: 'dependency-cruiser wrote a report that could not be read' };
  }
  // A run that saw no code must not count as a pass.
  if (!(summary.totalCruised > 0) || report.modules.length === 0) {
    return { findings: [], error: 'dependency-cruiser read no module: it did not see the code under apps/' };
  }
  if (!report.modules.some((module) => /\.tsx?$/.test(module.source))) {
    return { findings: [], error: 'dependency-cruiser read no TypeScript file: is the typescript package installed and supported?' };
  }
  const comments = new Map((summary.ruleSetUsed?.forbidden ?? []).map((rule) => [rule.name, rule.comment]));
  const sources = new Map();
  const sourceOf = (file) => {
    if (!sources.has(file)) sources.set(file, readSource(file));
    return sources.get(file);
  };
  const findings = summary.violations.map((violation) => {
    const name = violation.rule.name;
    // The import as written is the same on every machine; the resolved path of a package is not.
    const specifier = violation.unresolvedTo ?? violation.to;
    return {
      rule: /^rule-(\d+)-/.exec(name)?.[1] ?? 'boundaries',
      code: name,
      file: violation.from,
      line: violation.type === 'dependency' ? lineOfImport(sourceOf(violation.from), specifier) : 1,
      message: `${comments.get(name) ?? name} (imports '${specifier}')`,
      failing: violation.rule.severity === 'error',
    };
  });
  return { findings };
}

export async function check({ root }) {
  if (!existsSync(path.join(root, CONFIG))) return { findings: [], error: `${CONFIG} is missing at the app root` };
  let bin;
  try {
    const pkg = JSON.parse(readFileSync(path.join(root, 'node_modules/dependency-cruiser/package.json'), 'utf8'));
    bin = path.join(root, 'node_modules/dependency-cruiser', pkg.bin.depcruise);
  } catch {
    return { findings: [], error: 'dependency-cruiser is not installed (run pnpm install)' };
  }
  const ran = spawnSync(process.execPath, [bin, '--config', CONFIG, '--output-type', 'json', 'apps'], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (ran.error !== undefined || ran.status !== 0) {
    const detail = String(ran.stderr ?? '').trim().split(/\r?\n/)[0] ?? '';
    return { findings: [], error: `dependency-cruiser failed (exit ${ran.status ?? 'none'})${detail === '' ? '' : `: ${detail}`}` };
  }
  let report;
  try {
    report = JSON.parse(ran.stdout);
  } catch {
    return { findings: [], error: 'dependency-cruiser printed no JSON report' };
  }
  return findingsFromReport(report, (file) => {
    try {
      return readFileSync(path.join(root, file), 'utf8');
    } catch {
      return undefined;
    }
  });
}
