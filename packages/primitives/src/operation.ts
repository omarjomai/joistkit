// defineOperation (spec FR-007, FR-008, FR-010): a named business action with its input, output,
// policy and handler. The policy is required and has no default (misuse case a).
import type { z } from 'zod';
import type { OperationContext } from './context.js';
import type { Policy } from './policy.js';

/** `query` operations read (GET, input from the query string); `command` operations change state (POST). */
export type OperationKind = 'query' | 'command';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export interface HttpRoute {
  readonly method: HttpMethod;
  /** Must start with /api/. */
  readonly path: string;
}

export interface OperationOptions<N extends string, I extends z.ZodType, O extends z.ZodType> {
  /** Kebab-case; the operation is `<module>.<name>`. */
  name: N;
  kind: OperationKind;
  input: I;
  output: O;
  policy: Policy;
  /** Write one audit entry per successful call. Defaults to the module's `auditCommands` for commands. */
  audit?: boolean;
  /** Overrides the route convention (contracts/http-api.md). */
  http?: HttpRoute;
  /**
   * Commands only (spec 006). `'start'`: the output has `sessionToken: string | null`; a string is
   * sent as the session cookie (and left out of the body), null answers 401. `'end'`: the cookie is
   * cleared after success.
   */
  session?: 'start' | 'end';
  /** Top-level input fields stored as "[redacted]" in the audit entry, and never used as its subject (spec 006). */
  redact?: readonly (keyof z.input<I> & string)[];
  /** The organization the audit entry records, instead of the caller's (spec 006: sign-up, accept). */
  auditOrganization?: (output: z.output<O>) => string | null;
  handler: (ctx: OperationContext<z.output<I>>) => Promise<z.input<O>> | z.input<O>;
}

export interface OperationDefinition<N extends string = string, I extends z.ZodType = z.ZodType, O extends z.ZodType = z.ZodType> {
  readonly type: 'operation';
  readonly name: N;
  readonly kind: OperationKind;
  readonly input: I;
  readonly output: O;
  readonly policy: Policy;
  readonly audit: boolean | undefined;
  readonly http: HttpRoute | undefined;
  readonly session: 'start' | 'end' | undefined;
  readonly redact: readonly string[];
  readonly auditOrganization: ((output: z.output<O>) => string | null) | undefined;
  handler(ctx: OperationContext<z.output<I>>): Promise<z.input<O>> | z.input<O>;
}

export function defineOperation<const N extends string, I extends z.ZodType, O extends z.ZodType>(
  options: OperationOptions<N, I, O>,
): OperationDefinition<N, I, O> {
  if (!/^[a-z][a-z0-9-]*$/.test(options.name)) throw new Error(`defineOperation: name "${options.name}" must be lower-case kebab-case`);
  if ((options as { policy?: unknown }).policy === undefined) throw new Error(`defineOperation ${options.name}: a policy is required`);
  if (options.http && !options.http.path.startsWith('/api/')) throw new Error(`defineOperation ${options.name}: http.path must start with /api/`);
  return Object.freeze({
    type: 'operation',
    name: options.name,
    kind: options.kind,
    input: options.input,
    output: options.output,
    policy: options.policy,
    audit: options.audit,
    http: options.http,
    session: options.session,
    redact: [...(options.redact ?? [])],
    auditOrganization: options.auditOrganization,
    handler: options.handler,
  });
}
