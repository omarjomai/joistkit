// Within-run rework (research R6): agent-written lines later removed or replaced.
import { parseUnifiedDiff, type PathFilter } from './lines.ts';
import type { LineChange } from './replay.ts';

/**
 * Counts distinct meaningful lines that an agent tool call added and that a LATER tool call or a
 * manual edit removed, excluding lines present in the start state.
 */
export function reworkLines(
  changes: readonly LineChange[],
  startLines: ReadonlySet<string>,
  manualEditDiffs: readonly string[],
  ignored: PathFilter,
): number {
  const writtenAt = new Map<string, number>();
  const reworked = new Set<string>();

  const consider = (removed: readonly string[], index: number): void => {
    for (const line of removed) {
      const at = writtenAt.get(line);
      if (at !== undefined && at < index && !startLines.has(line)) reworked.add(line);
    }
  };

  for (const change of changes) {
    if (change.path && ignored(change.path)) continue;
    consider(change.removed, change.index);
    for (const line of change.added) if (!writtenAt.has(line)) writtenAt.set(line, change.index);
  }

  const afterAll = changes.length;
  for (const diff of manualEditDiffs) {
    for (const file of parseUnifiedDiff(diff)) if (!ignored(file.path)) consider(file.removed.map((l) => l.trim()), afterAll);
  }
  return reworked.size;
}
