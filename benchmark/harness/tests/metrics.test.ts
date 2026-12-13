import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeClaudeStream } from '../src/agents/claude-code.ts';
import { normalizeCodexRollouts, parseApplyPatch } from '../src/agents/codex.ts';
import { deriveState } from '../src/events.ts';
import { attribute } from '../src/metrics/attribution.ts';
import { cost } from '../src/metrics/cost.ts';
import { computeFlags, eventMetrics } from '../src/metrics/events-metrics.ts';
import { computeMetrics } from '../src/metrics/index.ts';
import { ignoreFilter } from '../src/metrics/lines.ts';
import { qualityMetrics } from '../src/metrics/quality.ts';
import { replay } from '../src/metrics/replay.ts';
import { reworkLines } from '../src/metrics/rework.ts';
import type { Prices, ToolCall } from '../src/schemas.ts';
import { ev, record, t } from './helpers.ts';

const ignored = ignoreFilter(['**/node_modules/**', '**/pnpm-lock.yaml']);
const call = (over: Partial<ToolCall>): ToolCall => ({ at: t(0), kind: 'other', inputText: '', removedText: '', addedText: '', ...over });

describe('event metrics', () => {
  it('excludes outages from time and counts corrections after the first done', () => {
    const events = [
      ev(0, 'run.started'),
      ev(10, 'outage.started'),
      ev(25, 'outage.ended'),
      ev(60, 'agent.exited', { exitCode: 0 }),
      ev(61, 'check.started'),
      ev(70, 'check.finished', { passed: false }),
      ev(71, 'correction.sent', { template: true }),
      ev(90, 'agent.exited', { exitCode: 0 }),
      ev(91, 'check.started'),
      ev(100, 'check.finished', { passed: true }),
    ];
    const m = eventMetrics(events, 180);
    expect(m.timeToWorkingMinutes).toBe(85);
    expect(m.firstPassSuccess).toBe(false);
    expect(m.humanCorrections).toBe(1);
    expect(deriveState(events)).toBe('completed');
  });

  it('caps timed-out runs at the time box', () => {
    const events = [ev(0, 'run.started'), ev(120, 'timebox.exceeded')];
    expect(eventMetrics(events, 120).timeToWorkingMinutes).toBe(120);
    expect(deriveState(events)).toBe('timed-out');
    expect(computeFlags(events, 2)).toEqual(['restart', 'time-box-exceeded']);
  });

  it('first pass succeeds only when the first check after the first done passes', () => {
    const events = [ev(0, 'run.started'), ev(30, 'agent.exited'), ev(40, 'check.finished', { passed: true })];
    expect(eventMetrics(events, 120).firstPassSuccess).toBe(true);
  });
});

describe('attribution', () => {
  const diff = [
    'diff --git a/src/a.ts b/src/a.ts',
    '+++ b/src/a.ts',
    '+export const answer = 42;',
    '+}',
    '+',
    'diff --git a/src/gen.ts b/src/gen.ts',
    '+++ b/src/gen.ts',
    '+export const generated = true;',
    'diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml',
    '+++ b/pnpm-lock.yaml',
    '+lockfileVersion: 9',
    'diff --git a/src/h.ts b/src/h.ts',
    '+++ b/src/h.ts',
    '+const viaHeredoc = 1;',
  ].join('\n');

  it('counts tool-input lines (including heredocs) as agent-written and skips trivial and ignored lines', () => {
    const calls = [
      call({ kind: 'write', path: 'src/a.ts', inputText: 'export const answer = 42;\n}', addedText: 'export const answer = 42;\n}' }),
      call({ kind: 'shell', inputText: "cat > src/h.ts <<'EOF'\nconst viaHeredoc = 1;\nEOF" }),
    ];
    expect(attribute(diff, replay(calls, '/w'), ignored)).toEqual({ changedLines: 3, agentWrittenLines: 2, agentWrittenShare: 0.6667 });
  });

  it('counts a line changed by a fragment edit (Claude Code Edit) as agent-written', () => {
    const calls = [
      call({ kind: 'write', path: '/w/src/h.ts', inputText: "export const heading = 'Helo';", addedText: "export const heading = 'Helo';" }),
      call({ kind: 'edit', path: '/w/src/h.ts', inputText: "'Hello'", removedText: "'Helo'", addedText: "'Hello'" }),
    ];
    const finalDiff = "diff --git a/src/h.ts b/src/h.ts\n+++ b/src/h.ts\n+export const heading = 'Hello';";
    expect(attribute(finalDiff, replay(calls, '/w'), ignored).agentWrittenShare).toBe(1);
  });

  it('replays edits on start-state files read from the bundle', () => {
    const start = (p: string) => (p === 'src/seed.ts' ? "export const limit = 5;\nexport const name = 'seed';" : undefined);
    const [change] = replay([call({ kind: 'edit', path: '/w/src/seed.ts', removedText: '5', addedText: '7' })], '/w', start);
    expect(change).toMatchObject({ path: 'src/seed.ts', added: ['export const limit = 7;'], removed: ['export const limit = 5;'] });
  });
});

describe('rework', () => {
  it('counts agent lines later removed, never seed lines, including whole-file rewrites and manual edits', () => {
    const calls = [
      call({ kind: 'write', path: 'a.ts', addedText: 'const a = 1;\nconst b = 2;\nconst seed = 0;' }),
      call({ kind: 'edit', path: 'a.ts', removedText: 'const a = 1;', addedText: 'const a = 10;' }),
      call({ kind: 'edit', path: 'a.ts', removedText: 'const seed = 0;', addedText: 'const seed = 1;' }),
      call({ kind: 'write', path: 'a.ts', addedText: 'const a = 10;\nconst c = 3;\nconst seed = 1;' }),
    ];
    const manual = ['diff --git a/a.ts b/a.ts\n+++ b/a.ts\n-const c = 3;\n+const c = 4;'];
    // removed: "const a = 1;" (edit), "const b = 2;" (rewrite), "const c = 3;" (manual); "const seed = 0;" is a seed line
    expect(reworkLines(replay(calls, '/w'), new Set(['const seed = 0;']), manual, ignored)).toBe(3);
  });

  it('counts a fragment edit of an agent-written line as rework', () => {
    const calls = [
      call({ kind: 'write', path: '/w/a.ts', addedText: "export const heading = 'Helo';" }),
      call({ kind: 'edit', path: '/w/a.ts', removedText: "'Helo'", addedText: "'Hello'" }),
    ];
    expect(reworkLines(replay(calls, '/w'), new Set(), [], ignored)).toBe(1);
  });
});

describe('quality and cost', () => {
  it('uses final minus start per 1,000 changed lines', () => {
    const finding = (id: string, severity: string) => ({ check_id: id, path: 'a.ts', extra: { severity, lines: id } });
    const q = qualityMetrics(
      { statistics: { total: { clones: 1 } } },
      { statistics: { total: { clones: 3 } } },
      { results: [finding('old', 'ERROR')] },
      { results: [finding('old', 'ERROR'), finding('new-high', 'ERROR'), finding('new-med', 'WARNING')] },
      500,
    );
    expect(q).toEqual({ duplicatedBlocksPer1k: 4, securityFindingsPer1k: { high: 2, medium: 2 } });
  });

  it('prices every model and refuses unknown ones', () => {
    const prices: Prices = {
      currency: 'USD',
      unit: 'per million tokens',
      source: 'test',
      date: '2026-10-02',
      models: { m: { inputPerMTok: 3, outputPerMTok: 15, cacheReadPerMTok: 0.3, cacheWritePerMTok: 3.75 } },
    };
    const usage = [{ at: t(0), model: 'm', input: 1_000_000, output: 100_000, cacheRead: 2_000_000, cacheWrite: 0 }];
    expect(cost(usage, prices)).toEqual({ tokens: { input: 1_000_000, output: 100_000, cacheRead: 2_000_000, cacheWrite: 0 }, usd: 5.1 });
    expect(() => cost([{ ...usage[0]!, model: 'x' }], prices)).toThrow(/No price/);
  });
});

describe('transcript normalizers', () => {
  it('claude: maps tools and counts each message usage once (latest value)', () => {
    const msg = (content: unknown[], output: number) => ({
      type: 'assistant',
      session_id: 's1',
      message: { id: 'm1', model: 'm', content, usage: { input_tokens: 10, output_tokens: output, cache_read_input_tokens: 5, cache_creation_input_tokens: 1 } },
    });
    const n = normalizeClaudeStream([
      { at: t(0), data: msg([{ type: 'tool_use', name: 'Edit', input: { file_path: '/w/a.ts', old_string: 'x', new_string: 'y' } }], 3) },
      { at: t(1), data: msg([{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }], 7) },
    ]);
    expect(n.sessionId).toBe('s1');
    expect(n.toolCalls.map((c) => c.kind)).toEqual(['edit', 'shell']);
    expect(n.usage).toHaveLength(1);
    expect(n.usage[0]).toMatchObject({ input: 10, output: 7, cacheRead: 5, cacheWrite: 1 });
  });

  it('codex: parses apply_patch per file and takes the final cumulative token total', () => {
    const patch = '*** Begin Patch\n*** Add File: src/x.ts\n+const x = 1;\n*** Update File: src/y.ts\n@@\n-const y = 1;\n+const y = 2;\n*** End Patch';
    expect(parseApplyPatch(t(0), patch).map((c) => [c.path, c.addedText, c.removedText])).toEqual([
      ['src/x.ts', 'const x = 1;', ''],
      ['src/y.ts', 'const y = 2;', 'const y = 1;'],
    ]);
    const lines = [
      { timestamp: t(0), type: 'session_meta', payload: { id: 'th1' } },
      { timestamp: t(0), type: 'turn_context', payload: { model: 'gpt-x' } },
      { timestamp: t(1), type: 'response_item', payload: { type: 'custom_tool_call', name: 'apply_patch', input: patch } },
      { timestamp: t(2), type: 'response_item', payload: { type: 'function_call', name: 'shell', arguments: JSON.stringify({ command: ['bash', '-lc', 'pnpm test'] }) } },
      { timestamp: t(3), type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 20 } } } },
      { timestamp: t(4), type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: 300, cached_input_tokens: 100, output_tokens: 50 } } } },
    ];
    const n = normalizeCodexRollouts([lines.map((l) => JSON.stringify(l)).join('\n')]);
    expect(n.sessionId).toBe('th1');
    expect(n.toolCalls.map((c) => c.kind)).toEqual(['patch', 'patch', 'shell']);
    expect(n.usage).toEqual([{ at: t(4), model: 'gpt-x', input: 200, output: 50, cacheRead: 100, cacheWrite: 0 }]);
  });
});

describe('bench metrics', () => {
  it('recomputes byte-identical metrics from evidence alone (SC-003)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'bench-run-'));
    const evidence = path.join(dir, 'evidence');
    mkdirSync(evidence, { recursive: true });
    writeFileSync(path.join(dir, 'run.json'), JSON.stringify(record({ metrics: null, metricsVersion: null, timeBoxMinutes: 180, category: 'add-feature' })));
    const events = [ev(0, 'run.started'), ev(40, 'agent.exited', { exitCode: 0 }), ev(41, 'check.started'), ev(50, 'check.finished', { passed: true })];
    writeFileSync(path.join(dir, 'events.jsonl'), events.map((e) => JSON.stringify(e)).join('\n'));
    const tool = { type: 'assistant', message: { id: 'm1', model: 'm', content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'src/a.ts', content: 'export const a = 1;' } }], usage: { input_tokens: 1000, output_tokens: 100 } } };
    writeFileSync(path.join(evidence, 'transcript.raw.jsonl'), JSON.stringify({ at: t(1), data: tool }));
    writeFileSync(path.join(evidence, 'final.diff'), 'diff --git a/src/a.ts b/src/a.ts\n+++ b/src/a.ts\n+export const a = 1;\n+export const gen = 2;');
    writeFileSync(path.join(evidence, 'ignore.json'), JSON.stringify({ patterns: ['**/node_modules/**'] }));
    writeFileSync(path.join(evidence, 'prices.json'), JSON.stringify({ currency: 'USD', unit: 'per million tokens', source: 's', date: 'd', models: { m: { inputPerMTok: 3, outputPerMTok: 15, cacheReadPerMTok: 0, cacheWritePerMTok: 0 } } }));
    writeFileSync(path.join(evidence, 'review.json'), JSON.stringify({ reviewer: 'o', startedAt: t(60), finishedAt: t(72), minutes: 12, issues: [{ category: 'security', severity: 'high', note: 'x' }] }));

    const a = JSON.stringify(computeMetrics(dir));
    const b = JSON.stringify(computeMetrics(dir));
    expect(a).toBe(b);
    const m = JSON.parse(a) as Record<string, unknown>;
    expect(m).toMatchObject({ timeToWorkingMinutes: 50, agentWrittenShare: 0.5, firstPassSuccess: true, changedLines: 2, reviewMinutes: 12 });
    expect(Object.keys(m)).toHaveLength(11);
    expect(readFileSync(path.join(dir, 'run.json'), 'utf8')).toContain('"metrics":null');
  });
});
