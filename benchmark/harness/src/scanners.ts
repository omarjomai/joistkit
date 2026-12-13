// Runs jscpd and Semgrep with the frozen configs and saves their JSON reports as evidence.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { benchPath } from './paths.ts';
import { run } from './proc.ts';
import type { JscpdReport, SemgrepReport } from './metrics/quality.ts';

export async function runSemgrep(dir: string, outFile: string): Promise<SemgrepReport> {
  const r = await run('semgrep', ['scan', '--config', benchPath('config', 'semgrep-rules.yml'), '--json', '--metrics=off', '--quiet', '--disable-version-check', '.'], { cwd: dir });
  if (r.code !== 0 && r.code !== 1) throw new Error(`semgrep failed (${r.code}): ${r.stderr.trim()}`);
  writeFileSync(outFile, r.stdout);
  return JSON.parse(r.stdout) as SemgrepReport;
}

export async function runJscpd(dir: string, outFile: string): Promise<JscpdReport> {
  const out = mkdtempSync(path.join(os.tmpdir(), 'bench-jscpd-'));
  try {
    const bin = benchPath('node_modules', '.bin', 'jscpd');
    const r = await run(bin, ['--config', benchPath('config', 'jscpd.json'), '--output', out, '.'], { cwd: dir });
    const report = path.join(out, 'jscpd-report.json');
    const text = existsSync(report) ? readFileSync(report, 'utf8') : '{"statistics":{"total":{"clones":0}},"duplicates":[]}';
    if (!existsSync(report) && r.code !== 0) throw new Error(`jscpd failed (${r.code}): ${r.stderr.trim()}`);
    writeFileSync(outFile, text);
    return JSON.parse(text) as JscpdReport;
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
