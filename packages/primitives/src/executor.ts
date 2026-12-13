// Runs one operation call (spec FR-010): validate the input, check the policy before any read or
// write, then in one transaction run the handler (and the handlers of the events it emits), parse
// the output with the output schema (which strips undeclared fields), and write the audit entry.
import type { z } from 'zod';
import { storeActor, type Actor } from './actor.js';
import type { RegisteredOperation, Registry } from './app.js';
import { tenantScope, type Context, type EventLike, type JobLike, type TenantEntity, type Transaction } from './context.js';
import { JoistError, Forbidden, Unauthenticated, ValidationFailed, toIssues } from './errors.js';
import type { EventDefinition } from './event.js';
import type { JobDefinition } from './job.js';
import { allows, describePolicy } from './policy.js';
import type { Store } from './store.js';

const internal = (message: string) => new JoistError('internal', message);

/** The handler context for one transaction and actor; emit and enqueue stay in that transaction. */
export function createContext(registry: Registry, store: Store, tx: Transaction, actor: Actor): Context {
  const ctx: Context = {
    actor,
    db: tx,
    tenant<E extends TenantEntity>(entity: E) {
      if (actor.organizationId === null) throw new Forbidden(`${entity.module}.${entity.name} is organization data and the caller has no organization`);
      return tenantScope(tx, entity, actor.organizationId);
    },
    async emit<P extends z.ZodType>(event: EventLike<P>, payload: z.input<P>) {
      const def = event as unknown as EventDefinition;
      const name = registry.eventNames.get(def);
      if (name === undefined) throw internal(`event "${event.name}" is not listed in any module of app ${registry.app.name}`);
      const parsed = def.payload.safeParse(payload);
      if (!parsed.success) throw internal(`event ${name}: invalid payload: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
      for (const handler of registry.handlers.get(def) ?? []) await handler.run({ ...ctx, payload: parsed.data });
    },
    async enqueue<P extends z.ZodType>(job: JobLike<P>, payload: z.input<P>) {
      const def = job as unknown as JobDefinition;
      const name = registry.jobNames.get(def);
      if (name === undefined) throw internal(`job "${job.name}" is not listed in any module of app ${registry.app.name}`);
      const parsed = def.payload.safeParse(payload);
      if (!parsed.success) throw internal(`job ${name}: invalid payload: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
      await store.writeJob(tx, { job: name, payload: parsed.data, actor: storeActor(actor), maxAttempts: def.maxAttempts });
    },
  };
  return ctx;
}

const idOf = (value: unknown): string | null => {
  const id = (value as { id?: unknown } | null | undefined)?.id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null;
};

function redact(input: unknown, sensitive: ReadonlySet<string>): unknown {
  if (sensitive.size === 0 || input === null || typeof input !== 'object' || Array.isArray(input)) return input;
  return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, sensitive.has(k) ? '[redacted]' : v]));
}

export async function executeOperation(registry: Registry, store: Store, op: RegisteredOperation, rawInput: unknown, actor: Actor): Promise<unknown> {
  const input = op.def.input.safeParse(rawInput);
  if (!input.success) throw new ValidationFailed(toIssues(input.error.issues));
  if (!allows(op.def.policy, actor)) {
    // Spec 006: a signed-out caller is told to sign in (401); a signed-in one lacks the permission (403).
    if (actor.userId === null && op.def.policy.kind !== 'public') throw new Unauthenticated(`operation ${op.fullName} needs a signed-in caller`);
    throw new Forbidden(`operation ${op.fullName} needs ${describePolicy(op.def.policy)}`);
  }
  return store.transaction(async (tx) => {
    const ctx = createContext(registry, store, tx, actor);
    const result = await op.def.handler({ ...ctx, input: input.data });
    const output = op.def.output.safeParse(result);
    if (!output.success) throw internal(`operation ${op.fullName} returned output that does not match its schema: ${output.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    if (op.audit) {
      await store.writeAudit(tx, {
        operation: op.fullName,
        userId: actor.userId,
        organizationId: op.def.auditOrganization ? op.def.auditOrganization(output.data) : actor.organizationId,
        // A redacted input (an invitation secret, say) is never the subject (spec 006).
        subjectId: idOf(output.data) ?? (op.def.redact.includes('id') ? null : idOf(input.data)),
        input: redact(input.data, op.sensitive) ?? null,
      });
    }
    return output.data;
  });
}
