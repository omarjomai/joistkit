// Single source of truth for every benchmark record (data-model.md, contracts/run-record.md).
import { z } from 'zod';

export const AGENTS = ['claude-code', 'codex'] as const;
export const Agent = z.enum(AGENTS);
export type Agent = z.infer<typeof Agent>;

export const Condition = z.enum(['smoke', 'baseline', 'codebase']);
export type Condition = z.infer<typeof Condition>;

export const Category = z.enum(['create-app', 'add-feature', 'change-feature', 'smoke']);
export type Category = z.infer<typeof Category>;

export const TIME_BOX_MINUTES: Record<Category, number> = {
  'create-app': 480,
  'add-feature': 180,
  'change-feature': 120,
  smoke: 30,
};

/** `<seed bundle name>@<git tag>`, e.g. `S1-backoffice@T04`; the bundle lives in seeds/<name>.bundle. */
export const SeedRef = z.string().regex(/^[A-Za-z0-9_-]+@[A-Za-z0-9._-]+$/);

export const EffortMix = z
  .object({ generic: z.number().min(0), partlyReusable: z.number().min(0), domainSpecific: z.number().min(0) })
  .refine((m) => m.generic + m.partlyReusable + m.domainSpecific === 100, 'effortMix must sum to 100');

export const TaskFrontMatter = z
  .object({
    id: z.string().regex(/^(T(0[1-9]|10)|SMOKE)$/),
    category: Category,
    title: z.string().min(1),
    /** Business domain (FR-006); the app #2 domain must be chosen outside the set's domains. */
    domain: z.string().min(1).optional(),
    /** FR-002: taken from a real delivered project, or representative of the operator's work. */
    origin: z.enum(['real', 'representative']).optional(),
    start: z.union([z.literal('empty'), SeedRef]),
    timeBoxMinutes: z.number().int().positive(),
    effortMix: EffortMix.optional(),
    reference: z.object({ seed: SeedRef, patch: z.string().optional() }).optional(),
    uiVocabulary: z.object({ en: z.array(z.string()).min(1), ar: z.array(z.string()).optional() }),
  })
  .refine((t) => t.timeBoxMinutes === TIME_BOX_MINUTES[t.category], 'timeBoxMinutes must match the category time box')
  .refine((t) => t.category === 'smoke' || (t.effortMix && t.reference && t.domain && t.origin), 'benchmark tasks need domain, origin, effortMix and reference')
  .refine((t) => t.category !== 'create-app' || t.start === 'empty', 'create-app tasks start empty')
  .refine(
    (t) => !['add-feature', 'change-feature'].includes(t.category) || t.start !== 'empty',
    'add/change tasks start from a seed',
  );
export type TaskFrontMatter = z.infer<typeof TaskFrontMatter>;

export const TaskValidation = z.object({
  failsOnStart: z.boolean(),
  passesOnReference: z.boolean(),
  seedPasses: z.boolean(),
  /** The task's before/ specs passed on the start state in both checks; true when it has none (research R8). */
  beforePasses: z.boolean(),
  /** Reference check, before phase included (both builds), research R8. */
  acceptanceSeconds: z.number(),
  filesFingerprint: z.string(),
  at: z.string(),
});
export type TaskValidation = z.infer<typeof TaskValidation>;

export const TaskSetManifest = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  frozenAt: z.string(),
  files: z.record(z.string(), z.string()),
  fingerprint: z.string(),
  validation: z.record(z.string(), TaskValidation),
});
export type TaskSetManifest = z.infer<typeof TaskSetManifest>;

/** An image reference pinned by digest: `name:tag@sha256:<64 hex>`. */
export const PinnedImage = z.string().regex(/^[a-z0-9][a-z0-9._/-]*:[A-Za-z0-9._-]+@sha256:[0-9a-f]{64}$/, 'image must be pinned as name:tag@sha256:<digest>');

/** `config/images.json`: images the harness starts itself (research R9). */
export const Images = z.object({
  description: z.string().optional(),
  mailpit: PinnedImage,
});
export type Images = z.infer<typeof Images>;

export const AgentConfig = z.object({
  agent: Agent,
  /** Linux user the agent runs as (isolation, research R2). */
  user: z.string().regex(/^[a-z_][a-z0-9_-]*$/),
  version: z.string().min(1),
  model: z.string(),
  command: z.string().min(1),
  versionArgs: z.array(z.string()),
  launchArgs: z.array(z.string()),
  resumeArgs: z.array(z.string()),
  configHomeEnv: z.string().min(1),
  env: z.record(z.string(), z.string()),
  secretEnv: z.array(z.string()),
  settings: z.record(z.string(), z.unknown()),
});
export type AgentConfig = z.infer<typeof AgentConfig>;

export const Machine = z.object({
  os: z.string(),
  cpu: z.string(),
  cores: z.number(),
  ramGb: z.number(),
  docker: z.string(),
});
export type Machine = z.infer<typeof Machine>;

/** A task set the plan used before `bench plan --adopt-manifest` moved it to a fixed one. */
export const ReplacedManifest = z.object({
  fingerprint: z.string(),
  version: z.string(),
  replacedAt: z.string(),
  reason: z.string().min(1),
});
export type ReplacedManifest = z.infer<typeof ReplacedManifest>;

export const RunPlan = z.object({
  condition: Condition,
  prngSeed: z.number().int(),
  createdAt: z.string(),
  /** The task set new runs must match; changed only by `bench plan --adopt-manifest`. */
  manifestFingerprint: z.string(),
  manifestVersion: z.string(),
  /** Earlier task sets of this plan, oldest first; the report accepts their runs only after a recheck. */
  manifestHistory: z.array(ReplacedManifest),
  machine: Machine,
  order: z.record(Agent, z.array(z.string())),
});
export type RunPlan = z.infer<typeof RunPlan>;

export const EVENT_TYPES = [
  'run.started',
  'agent.exited',
  'check.started',
  'check.finished',
  'correction.sent',
  'edit.recorded',
  'outage.started',
  'outage.ended',
  'run.resumed',
  'run.flagged',
  'timebox.exceeded',
  'run.completed',
  'run.restarted',
  'run.invalidated',
  'run.rechecked',
  'review.started',
  'review.finished',
] as const;
export const RunEvent = z.object({
  at: z.string(),
  type: z.enum(EVENT_TYPES),
  data: z.record(z.string(), z.unknown()).default({}),
});
export type RunEvent = z.infer<typeof RunEvent>;
export type EventType = (typeof EVENT_TYPES)[number];

export const CheckStep = z.enum(['install', 'typecheck', 'test', 'acceptance', 'security']);
export type CheckStep = z.infer<typeof CheckStep>;
export const CheckResult = z.object({ step: CheckStep, passed: z.boolean(), log: z.string(), skipped: z.boolean().optional() });
export type CheckResult = z.infer<typeof CheckResult>;

export const ToolCall = z.object({
  at: z.string(),
  kind: z.enum(['write', 'edit', 'patch', 'shell', 'read', 'other']),
  path: z.string().optional(),
  inputText: z.string(),
  removedText: z.string(),
  addedText: z.string(),
});
export type ToolCall = z.infer<typeof ToolCall>;

export const Usage = z.object({
  at: z.string(),
  model: z.string(),
  input: z.number(),
  output: z.number(),
  cacheRead: z.number(),
  cacheWrite: z.number(),
});
export type Usage = z.infer<typeof Usage>;

export const NormalizedTranscript = z.object({
  sessionId: z.string().nullable(),
  toolCalls: z.array(ToolCall),
  usage: z.array(Usage),
});
export type NormalizedTranscript = z.infer<typeof NormalizedTranscript>;

export const FLAGS = [
  'intervention',
  'free-text-correction',
  'manual-edit',
  'outage',
  'restart',
  'resumed-after-crash',
  'time-box-exceeded',
  'concurrent',
  'ambiguous-task',
] as const;
export const Flag = z.enum(FLAGS);
export type Flag = z.infer<typeof Flag>;

export const REVIEW_CATEGORIES = [
  'correctness',
  'security',
  'permissions-and-tenancy',
  'duplication',
  'consistency',
  'maintainability',
] as const;
export const ReviewIssue = z.object({
  category: z.enum(REVIEW_CATEGORIES),
  severity: z.enum(['high', 'medium', 'low']),
  note: z.string(),
});
export const ReviewIssues = z.array(ReviewIssue);
export const Review = z.object({
  reviewer: z.string(),
  startedAt: z.string(),
  finishedAt: z.string(),
  minutes: z.number(),
  issues: ReviewIssues,
});
export type Review = z.infer<typeof Review>;

export const MetricValues = z.object({
  timeToWorkingMinutes: z.number(),
  agentWrittenShare: z.number().min(0).max(1),
  firstPassSuccess: z.boolean(),
  humanCorrections: z.number().int(),
  reworkLines: z.number().int(),
  changedLines: z.number().int(),
  duplicatedBlocksPer1k: z.number(),
  securityFindingsPer1k: z.object({ high: z.number(), medium: z.number() }),
  reviewMinutes: z.number().nullable(),
  reviewIssues: z.record(z.string(), z.number()).nullable(),
  cost: z.object({
    tokens: z.object({ input: z.number(), output: z.number(), cacheRead: z.number(), cacheWrite: z.number() }),
    usd: z.number(),
  }),
});
export type MetricValues = z.infer<typeof MetricValues>;

export const METRICS_VERSION = '1';

export const RunState = z.enum([
  'planned',
  'running',
  'done-reported',
  'checking',
  'failed-check',
  'completed',
  'timed-out',
  'restarted',
  'invalid',
]);
export type RunState = z.infer<typeof RunState>;

export const RunRecord = z.object({
  runId: z.string(),
  condition: Condition,
  agent: Agent,
  taskId: z.string(),
  category: Category,
  attempt: z.number().int().positive(),
  timeBoxMinutes: z.number().int().positive(),
  manifestFingerprint: z.string().nullable(),
  agentConfig: AgentConfig,
  observedVersion: z.string(),
  machine: Machine,
  workspace: z.string(),
  startCommit: z.string(),
  finalCommit: z.string().nullable(),
  state: RunState,
  flags: z.array(Flag),
  metrics: MetricValues.nullable(),
  metricsVersion: z.string().nullable(),
});
export type RunRecord = z.infer<typeof RunRecord>;

export const Prices = z.object({
  currency: z.string(),
  unit: z.string(),
  source: z.string(),
  date: z.string(),
  models: z.record(
    z.string(),
    z.object({
      inputPerMTok: z.number(),
      outputPerMTok: z.number(),
      cacheReadPerMTok: z.number(),
      cacheWritePerMTok: z.number(),
    }),
  ),
});
export type Prices = z.infer<typeof Prices>;

/** Spend cap per condition (`results/<condition>/budget.json`); not part of the frozen task set. */
export const Budget = z.object({
  usd: z.number().positive(),
  history: z.array(z.object({ at: z.string(), usd: z.number().positive(), note: z.string() })).min(1),
});
export type Budget = z.infer<typeof Budget>;
