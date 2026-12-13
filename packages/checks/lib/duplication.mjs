// joist-check duplication: architecture rule 9, no duplicated block above the threshold of the
// app's .jscpd.json. jscpd's own exit status is usable (0 clean, the status asked for on clones,
// anything else a tool error), but the findings must come from its JSON report, and a report left
// by an earlier run must never be read as this run's result.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const CONFIG = '.jscpd.json';
const CLONES_STATUS = 3;
const slash = (p) => String(p).replaceAll('\\', '/');

/** Decides from the tool's exit status and report: clean, clones, or an error. */
export function evaluate({ status, reportText, output }) {
  if (status !== 0 && status !== CLONES_STATUS) {
    const lines = String(output ?? '').split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('Using config'));
    return { findings: [], error: `jscpd failed (exit ${status ?? 'none'})${lines.length > 0 ? `: ${lines[0]}` : ''}` };
  }
  if (reportText === undefined) return { findings: [], error: `jscpd exited ${status} and wrote no report` };
  let duplicates;
  try {
    duplicates = JSON.parse(reportText).duplicates;
  } catch {
    duplicates = undefined;
  }
  if (!Array.isArray(duplicates)) return { findings: [], error: 'the jscpd report could not be read' };
  if (status === CLONES_STATUS && duplicates.length === 0) return { findings: [], error: `jscpd exited ${CLONES_STATUS} (clones found), but its report lists no clone` };
  const findings = duplicates.map((clone) => {
    const places = [clone.firstFile, clone.secondFile]
      .map((place) => ({ name: slash(place.name), start: place.start, end: place.end }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.start - b.start));
    const [first, second] = places;
    const tokens = Number.isInteger(clone.tokens) ? ` (${clone.tokens} tokens)` : '';
    return {
      rule: '9',
      code: 'duplicate',
      file: first.name,
      line: first.start,
      message: `Rule 9: ${clone.lines} duplicated lines${tokens} in ${first.name}:${first.start}-${first.end} and ${second.name}:${second.start}-${second.end}. Reuse by import, not by copy.`,
    };
  });
  return { findings };
}

export async function check({ root }) {
  const configFile = path.join(root, CONFIG);
  if (!existsSync(configFile)) return { findings: [], error: `${CONFIG} is missing at the app root` };
  let bin;
  let output = '.joist/jscpd';
  try {
    const pkg = JSON.parse(readFileSync(path.join(root, 'node_modules/jscpd/package.json'), 'utf8'));
    bin = path.join(root, 'node_modules/jscpd', typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.jscpd);
  } catch {
    return { findings: [], error: 'jscpd is not installed (run pnpm install)' };
  }
  try {
    const configured = JSON.parse(readFileSync(configFile, 'utf8')).output;
    if (typeof configured === 'string') output = configured;
  } catch {
    /* jscpd reports a config it cannot read */
  }
  const report = path.join(root, output, 'jscpd-report.json');
  rmSync(report, { force: true });
  const ran = spawnSync(process.execPath, [bin, '--config', CONFIG, '--exit-code', String(CLONES_STATUS), '.'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const reportText = existsSync(report) ? readFileSync(report, 'utf8') : undefined;
  // The report is this run's only: it is removed again so that it cannot be mistaken for a later one.
  rmSync(report, { force: true });
  return evaluate({ status: ran.error === undefined ? ran.status : null, reportText, output: `${ran.stdout ?? ''}${ran.stderr ?? ''}` });
}
