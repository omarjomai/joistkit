// Duplication (jscpd) and security (Semgrep) deltas between start and final state (research R10).

export interface JscpdReport {
  statistics?: { total?: { clones?: number } };
  duplicates?: unknown[];
}

export interface SemgrepFinding {
  check_id: string;
  path: string;
  extra?: { severity?: string; lines?: string };
}

export interface SemgrepReport {
  results?: SemgrepFinding[];
}

export const cloneCount = (r: JscpdReport | null): number => r?.statistics?.total?.clones ?? r?.duplicates?.length ?? 0;

const findingKey = (f: SemgrepFinding): string =>
  `${f.check_id}|${f.path.replace(/\\/g, '/')}|${(f.extra?.lines ?? '').replace(/\s+/g, ' ').trim()}`;

/** Findings present in `final` but not in `start`, matched by rule id, file and normalized line text. */
export function newFindings(start: SemgrepReport | null, final: SemgrepReport | null): SemgrepFinding[] {
  const before = new Set((start?.results ?? []).map(findingKey));
  return (final?.results ?? []).filter((f) => !before.has(findingKey(f)));
}

export function severityCounts(findings: readonly SemgrepFinding[]): { high: number; medium: number } {
  return {
    high: findings.filter((f) => f.extra?.severity === 'ERROR').length,
    medium: findings.filter((f) => f.extra?.severity === 'WARNING').length,
  };
}

export const per1k = (count: number, changedLines: number): number =>
  changedLines > 0 ? round((count * 1000) / changedLines) : 0;

export const round = (n: number, digits = 3): number => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function qualityMetrics(
  jscpdStart: JscpdReport | null,
  jscpdFinal: JscpdReport | null,
  semgrepStart: SemgrepReport | null,
  semgrepFinal: SemgrepReport | null,
  changedLines: number,
): { duplicatedBlocksPer1k: number; securityFindingsPer1k: { high: number; medium: number } } {
  const dup = Math.max(0, cloneCount(jscpdFinal) - cloneCount(jscpdStart));
  const sec = severityCounts(newFindings(semgrepStart, semgrepFinal));
  return {
    duplicatedBlocksPer1k: per1k(dup, changedLines),
    securityFindingsPer1k: { high: per1k(sec.high, changedLines), medium: per1k(sec.medium, changedLines) },
  };
}
