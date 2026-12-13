#!/usr/bin/env node
// `bench` command dispatch (contracts/bench-cli.md). Non-interactive; --json for machine output.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { readBudget, setBudget, spentUsd } from './budget.ts';
import { BenchError, EXIT, writeJson } from './io.ts';
import { check, correct, edit, flag, outage, recheck, restart, resume } from './lifecycle.ts';
import { freeze, isValid, validateTask, verifySet } from './manifest.ts';
import { computeMetrics } from './metrics/index.ts';
import { parseRunId, runDir } from './paths.ts';
import { adoptManifest, createPlan, status } from './plan.ts';
import { writeReport } from './report.ts';
import { finishReview, startReview } from './review.ts';
import { loadRunCtx, saveRecord, startRun } from './run.ts';
import { Agent, Condition, METRICS_VERSION } from './schemas.ts';
import { BENCHMARK_TASK_IDS } from './tasks.ts';
import { HARNESS_UMASK } from './workspace.ts';

const USAGE = `bench <command> [options] [--json]

  validate-task <id> | --all          check fails on start, passes on reference, seed suite and before/ step pass
  freeze [--bump major|minor|patch]   write manifest.json (requires validated 3/4/3 set)
  verify-set                          compare files with manifest.json
  plan --condition <c> [--seed <n>]   random order per agent
  plan --condition <c> --adopt-manifest --reason <text>   move the plan to the re-frozen set (check fix)
  budget --condition <c> [--usd <n> --note <text>]   show or set the spend cap
  run --agent <a> --condition <c> [--task <id>]
  correct <runId> [--free-text <file>]
  edit <runId> --note <text>
  check <runId>
  resume <runId> --reason <text>
  outage start|end <runId> --reason <text>
  restart <runId> --reason <text>
  flag <runId> <flag> --note <text>
  recheck <runId>
  review start|finish <runId> [--issues <file>]   start prints the task's review notes
  metrics <runId>
  report --condition <c>
  status --condition <c>`;

process.umask(HARNESS_UMASK);

const { values: opts, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    json: { type: 'boolean', default: false },
    all: { type: 'boolean', default: false },
    'adopt-manifest': { type: 'boolean', default: false },
    bump: { type: 'string' },
    condition: { type: 'string' },
    seed: { type: 'string' },
    usd: { type: 'string' },
    agent: { type: 'string' },
    task: { type: 'string' },
    'free-text': { type: 'string' },
    note: { type: 'string' },
    reason: { type: 'string' },
    issues: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

const [command, ...args] = positionals;

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined || value === '') throw new BenchError(`Missing ${what}\n\n${USAGE}`, EXIT.usage);
  return value;
}

const condition = () => Condition.parse(need(opts.condition, '--condition'));
const runIdArg = (i = 0) => need(args[i], '<runId>');

function out(result: unknown, human: string): void {
  if (opts.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else process.stdout.write(`${human}\n`);
}

async function main(): Promise<number> {
  if (opts.help || !command) {
    process.stdout.write(`${USAGE}\n`);
    return opts.help ? EXIT.ok : EXIT.usage;
  }
  switch (command) {
    case 'validate-task': {
      const ids = opts.all ? [...BENCHMARK_TASK_IDS] : [need(args[0], '<id> or --all')];
      const results: Record<string, unknown> = {};
      let ok = true;
      for (const id of ids) {
        const v = await validateTask(id);
        results[id] = v;
        const pass = isValid(v);
        ok &&= pass;
        process.stderr.write(
          `${id}: ${pass ? 'PASS' : 'FAIL'} (fails on start: ${v.failsOnStart}, passes on reference: ${v.passesOnReference}, seed: ${v.seedPasses}, before step: ${v.beforePasses}, ${v.acceptanceSeconds}s)\n`,
        );
      }
      out(results, ok ? 'All validated' : 'Validation failed');
      return ok ? EXIT.ok : EXIT.failed;
    }
    case 'freeze': {
      const kind = (opts.bump ?? 'major') as 'major' | 'minor' | 'patch';
      if (!['major', 'minor', 'patch'].includes(kind)) throw new BenchError('--bump must be major, minor or patch', EXIT.usage);
      const m = freeze(kind);
      out(m, `Frozen task set ${m.version} (${m.fingerprint}), ${Object.keys(m.files).length} files`);
      return EXIT.ok;
    }
    case 'verify-set': {
      const r = verifySet();
      out(r, r.ok ? `Task set matches manifest (${r.fingerprint})` : `Mismatch:\n- ${r.mismatches.join('\n- ')}`);
      return r.ok ? EXIT.ok : EXIT.failed;
    }
    case 'plan': {
      if (opts['adopt-manifest']) {
        if (opts.seed !== undefined) throw new BenchError('--adopt-manifest keeps the plan seed; drop --seed', EXIT.usage);
        const c = condition();
        const p = adoptManifest(c, need(opts.reason, '--reason'));
        const old = p.manifestHistory.at(-1)!;
        out(
          p,
          `${c} plan now uses task set ${p.manifestVersion} (${p.manifestFingerprint}); ${old.version} kept in its history, seed and order unchanged.\n` +
            'Recheck every finished run made on an earlier version (bench recheck <runId>) before bench report.',
        );
        return EXIT.ok;
      }
      const seed = opts.seed === undefined ? undefined : Number(opts.seed);
      const p = await createPlan(condition(), seed);
      out(p, Object.entries(p.order).map(([a, o]) => `${a}: ${o.join(' → ')}`).join('\n') + `\nseed ${p.prngSeed}`);
      return EXIT.ok;
    }
    case 'budget': {
      const c = condition();
      if (opts.usd !== undefined) setBudget(c, Number(opts.usd), need(opts.note, '--note'));
      const budget = readBudget(c);
      const spent = spentUsd(c);
      out({ budget, spentUsd: spent }, budget ? `${c}: $${spent} spent of $${budget.usd}` : `${c}: no budget set ($${spent} spent)`);
      return EXIT.ok;
    }
    case 'run': {
      const r = await startRun({ agent: Agent.parse(need(opts.agent, '--agent')), condition: condition(), taskId: opts.task });
      out(r, `${r.runId}: ${r.state}`);
      return r.state === 'failed-check' ? EXIT.failed : EXIT.ok;
    }
    case 'correct':
      await correct(runIdArg(), opts['free-text']);
      return report(runIdArg());
    case 'edit':
      await edit(runIdArg(), need(opts.note, '--note'));
      return report(runIdArg());
    case 'check':
      await check(runIdArg());
      return report(runIdArg());
    case 'resume':
      await resume(runIdArg(), need(opts.reason, '--reason'));
      return report(runIdArg());
    case 'outage': {
      const phase = need(args[0], 'start|end');
      if (phase !== 'start' && phase !== 'end') throw new BenchError('outage start|end', EXIT.usage);
      const r = outage(runIdArg(1), phase, need(opts.reason, '--reason'));
      out(r, r.restartRequired ? `Outage of ${r.minutes.toFixed(1)} min: restart required (bench restart ${args[1]})` : `Outage ${phase} logged`);
      return r.restartRequired ? EXIT.failed : EXIT.ok;
    }
    case 'restart': {
      const id = await restart(runIdArg(), need(opts.reason, '--reason'));
      return report(id);
    }
    case 'flag':
      flag(runIdArg(), need(args[1], '<flag>'), need(opts.note, '--note'));
      out({ ok: true }, 'Flag recorded');
      return EXIT.ok;
    case 'recheck': {
      // recheck() refuses files that do not match the manifest (outside smoke runs).
      const passed = await recheck(runIdArg());
      out({ passed }, passed ? 'Recheck passed' : 'Recheck failed');
      return passed ? EXIT.ok : EXIT.failed;
    }
    case 'review': {
      const phase = need(args[0], 'start|finish');
      const id = runIdArg(1);
      if (phase === 'start') {
        const { notes } = startReview(id);
        out(
          { ok: true, reviewNotes: notes },
          notes ? `Review of ${id} started. Also check these review notes in the code:

${notes}` : `Review of ${id} started`,
        );
      } else if (phase === 'finish') {
        const r = finishReview(id, need(opts.issues, '--issues'));
        out(r, `Review finished: ${r.minutes} min, ${r.issues.length} issues`);
      } else throw new BenchError('review start|finish', EXIT.usage);
      return EXIT.ok;
    }
    case 'metrics': {
      const id = runIdArg();
      const dir = runDir(parseRunId(id));
      const metrics = computeMetrics(dir);
      const ctx = loadRunCtx(id);
      saveRecord(ctx, { metrics, metricsVersion: METRICS_VERSION });
      writeJson(path.join(dir, 'evidence', 'metrics.json'), metrics);
      out(metrics, JSON.stringify(metrics, null, 2));
      return EXIT.ok;
    }
    case 'report': {
      const r = writeReport(condition());
      const met = r.gateG0.every((g) => g.met);
      out(r, `Report written to results/${r.condition}/report.md — G0 ${met ? 'met' : 'NOT met'}`);
      return EXIT.ok;
    }
    case 'status': {
      const s = status(condition());
      const lines = s.rows.map((r) => `${r.agent.padEnd(12)} ${r.taskId}  ${r.state.padEnd(13)} ${r.elapsedMinutes ?? '-'} / ${r.timeBoxMinutes ?? '-'} min`);
      out(s, `${lines.join('\n')}\nnext: ${JSON.stringify(s.next)}`);
      return EXIT.ok;
    }
    default:
      throw new BenchError(`Unknown command ${command}\n\n${USAGE}`, EXIT.usage);
  }
}

function report(runId: string): number {
  const ctx = loadRunCtx(runId);
  out(ctx.record, `${runId}: ${ctx.record.state}`);
  return ctx.record.state === 'failed-check' ? EXIT.failed : EXIT.ok;
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    const code = err instanceof BenchError ? err.exitCode : err instanceof Error && err.name === 'ZodError' ? EXIT.usage : EXIT.failed;
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(code);
  },
);
