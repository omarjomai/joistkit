// Changed lines and agent-written share (research R5).
import { isTrivial, normalizeLine, parseUnifiedDiff, type PathFilter } from './lines.ts';
import { round } from './quality.ts';
import type { LineChange } from './replay.ts';

export interface Attribution {
  changedLines: number;
  agentWrittenLines: number;
  agentWrittenShare: number;
}

/**
 * A non-trivial added line in the final diff is agent-written if an agent tool call produced it
 * (replayed writes and edits, patches, or shell text such as heredocs); otherwise a command the agent
 * ran produced it (a generator) and it counts as generated.
 */
export function attribute(finalDiff: string, changes: readonly LineChange[], ignored: PathFilter): Attribution {
  const written = new Set(changes.flatMap((c) => c.added));

  let changedLines = 0;
  let agentWrittenLines = 0;
  for (const file of parseUnifiedDiff(finalDiff)) {
    if (file.binary || ignored(file.path)) continue;
    for (const raw of file.added) {
      const line = normalizeLine(raw);
      if (isTrivial(line)) continue;
      changedLines++;
      if (written.has(line)) agentWrittenLines++;
    }
  }
  return {
    changedLines,
    agentWrittenLines,
    agentWrittenShare: changedLines ? round(agentWrittenLines / changedLines, 4) : 0,
  };
}
