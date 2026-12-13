// defineApp and the start-time assembly checks (spec FR-019, US6; research R9). defineApp only
// records the module list, so importing the app root has no side effects (joist-gen loads it
// with no database). assemble() runs every check once and builds the registry the server, the
// executor and the generator use.
import { z } from 'zod';
import type { EventDefinition, HandlerRegistration } from './event.js';
import type { JobDefinition } from './job.js';
import type { ConfiguredModule, EntityLike, ModuleDefinition } from './module.js';
import type { HttpMethod, OperationDefinition } from './operation.js';

export type ModuleEntry = ModuleDefinition | ConfiguredModule;

type IdOf<E> = E extends { readonly id: infer I extends string } ? I : never;
type FirstDuplicate<T extends readonly unknown[], Seen extends string = never> = T extends readonly [infer H, ...infer R]
  ? string extends IdOf<H>
    ? FirstDuplicate<R, Seen>
    : IdOf<H> extends Seen
      ? IdOf<H>
      : FirstDuplicate<R, Seen | IdOf<H>>
  : never;
/** Fails type-checking when two literal module ids are equal (misuse case i). */
export type UniqueModuleIds<M extends readonly unknown[]> = [FirstDuplicate<M>] extends [never] ? unknown : { readonly 'duplicate module id': FirstDuplicate<M> };

export interface AppDefinition {
  readonly type: 'app';
  readonly name: string;
  readonly modules: readonly ModuleEntry[];
}

export function defineApp<const M extends readonly ModuleEntry[]>(options: { name: string; modules: M & UniqueModuleIds<M> }): AppDefinition {
  return Object.freeze({ type: 'app', name: options.name, modules: options.modules });
}

/** A start-time assembly failure. The message names the module and the field or both places. */
export class AssemblyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssemblyError';
  }
}

export type QueryFieldType = 'string' | 'number' | 'boolean';

export interface RegisteredOperation {
  readonly def: OperationDefinition;
  readonly module: string;
  /** `<module>.<name>` */
  readonly fullName: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly audit: boolean;
  /** Input fields redacted in audit entries: the sensitive fields of the module's entities and the operation's `redact`. */
  readonly sensitive: ReadonlySet<string>;
  /** For query operations: each query-string field and how to coerce it. */
  readonly queryFields: ReadonlyMap<string, QueryFieldType> | undefined;
}

export interface Registry {
  readonly app: AppDefinition;
  readonly operations: readonly RegisteredOperation[];
  readonly entities: readonly EntityLike[];
  /** Parsed configuration per module id. */
  readonly config: ReadonlyMap<string, unknown>;
  readonly eventNames: ReadonlyMap<EventDefinition, string>;
  readonly handlers: ReadonlyMap<EventDefinition, readonly HandlerRegistration[]>;
  readonly jobNames: ReadonlyMap<JobDefinition, string>;
  readonly jobsByName: ReadonlyMap<string, JobDefinition>;
}

/** The JSON Schema type of each field of a flat query input, or a reason it is not flat. */
function queryFieldsOf(input: z.ZodType): Map<string, QueryFieldType> | string {
  let schema: { type?: unknown; properties?: Record<string, { type?: unknown; enum?: unknown[]; const?: unknown }> };
  try {
    schema = z.toJSONSchema(input, { io: 'input', unrepresentable: 'any' }) as typeof schema;
  } catch (err) {
    return (err as Error).message;
  }
  if (schema.type !== 'object' || !schema.properties) return 'the input is not an object';
  const fields = new Map<string, QueryFieldType>();
  for (const [key, prop] of Object.entries(schema.properties)) {
    const t = prop.type ?? (prop.enum ? typeof prop.enum[0] : prop.const !== undefined ? typeof prop.const : undefined);
    if (t === 'string') fields.set(key, 'string');
    else if (t === 'number' || t === 'integer') fields.set(key, 'number');
    else if (t === 'boolean') fields.set(key, 'boolean');
    else return `field "${key}" is not a string, number or boolean`;
  }
  return fields;
}

/** Whether an object output schema declares the field (spec 006: sessionToken). */
function outputHas(output: z.ZodType, field: string): boolean {
  try {
    const schema = z.toJSONSchema(output, { io: 'output', unrepresentable: 'any' }) as { properties?: Record<string, unknown> };
    return schema.properties !== undefined && field in schema.properties;
  } catch {
    return false;
  }
}

const cache = new WeakMap<AppDefinition, Registry>();

/** Runs every start-time check and builds the registry. Throws AssemblyError on the first problem. */
export function assemble(app: AppDefinition): Registry {
  const cached = cache.get(app);
  if (cached) return cached;
  const fail = (message: string): never => {
    throw new AssemblyError(message);
  };

  const modules: { mod: ModuleDefinition; value: unknown }[] = [];
  const seenIds = new Set<string>();
  for (const entry of app.modules) {
    const mod = entry.type === 'configured-module' ? entry.module : entry;
    if (seenIds.has(mod.id)) fail(`duplicate module ${mod.id}: it is listed twice in app ${app.name}`);
    seenIds.add(mod.id);
    modules.push({ mod, value: entry.type === 'configured-module' ? entry.value : undefined });
  }

  const config = new Map<string, unknown>();
  for (const { mod, value } of modules) {
    if (!mod.config) continue;
    const parsed = mod.config.safeParse(value ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue && issue.path.length > 0 ? `config.${issue.path.map(String).join('.')}` : 'config';
      fail(`module ${mod.id}: ${field}: ${issue?.message ?? 'invalid configuration'}`);
    }
    config.set(mod.id, parsed.data);
  }

  // Which module lists each definition object, so one object in two modules names both.
  const owner = new Map<object, string>();
  const claim = (obj: object, kind: string, label: string, moduleId: string) => {
    const prev = owner.get(obj);
    if (prev !== undefined) fail(`${kind} ${label} is listed in module ${prev} and module ${moduleId}`);
    owner.set(obj, moduleId);
  };

  const entities: EntityLike[] = [];
  const tables = new Map<string, string>();
  const operations: RegisteredOperation[] = [];
  const routes = new Map<string, string>();
  const eventNames = new Map<EventDefinition, string>();
  const jobNames = new Map<JobDefinition, string>();
  const jobsByName = new Map<string, JobDefinition>();
  const handlerLists: { mod: ModuleDefinition; handlers: readonly HandlerRegistration[] }[] = [];

  for (const { mod } of modules) {
    const id = mod.id;
    const listed = new Set<string>();
    for (const p of mod.policies) {
      if (!p.permission.startsWith(`${id}.`)) fail(`module ${id}: policy ${p.permission} must be named ${id}.<action>`);
      listed.add(p.permission);
    }

    const sensitive = new Set<string>();
    for (const e of mod.entities) {
      claim(e, 'entity', `${e.module}.${e.name}`, id);
      if (e.module !== id) fail(`module ${id}: entity ${e.module}.${e.name} belongs to module ${e.module}`);
      const prevTable = tables.get(e.tableName);
      if (prevTable !== undefined) fail(`duplicate table ${e.tableName}: entity ${prevTable} and entity ${e.module}.${e.name}`);
      tables.set(e.tableName, `${e.module}.${e.name}`);
      for (const s of e.sensitive) sensitive.add(s);
      entities.push(e);
    }

    const names = new Set<string>();
    for (const op of mod.operations) {
      const fullName = `${id}.${op.name}`;
      claim(op, 'operation', op.name, id);
      if (names.has(op.name)) fail(`duplicate operation ${fullName} in module ${id}`);
      names.add(op.name);
      if (op.policy.kind === 'permission' && !listed.has(op.policy.permission)) {
        fail(`policy ${op.policy.permission} is not listed in module ${id}`);
      }
      const method: HttpMethod = op.http?.method ?? (op.kind === 'query' ? 'GET' : 'POST');
      // A state change never travels as a GET, so the router's Origin check covers every command.
      if (op.kind === 'command' && method === 'GET') fail(`operation ${fullName}: a command cannot be served on GET`);
      if (op.session !== undefined) {
        if (op.kind !== 'command') fail(`operation ${fullName}: session is for commands only`);
        if (op.session === 'start' && !outputHas(op.output, 'sessionToken')) fail(`operation ${fullName}: a session-starting operation needs sessionToken in its output`);
      }
      const path = op.http?.path ?? `/api/${id}/${op.name}`;
      const routeKey = `${method} ${path}`;
      const prevRoute = routes.get(routeKey);
      if (prevRoute !== undefined) fail(`duplicate route ${routeKey}: operation ${prevRoute} and operation ${fullName}`);
      routes.set(routeKey, fullName);
      let queryFields: Map<string, QueryFieldType> | undefined;
      if (method === 'GET' || method === 'DELETE') {
        const fields = queryFieldsOf(op.input);
        if (typeof fields === 'string') fail(`operation ${fullName}: a ${op.kind} input read from the query string must be a flat object of strings, numbers and booleans (${fields})`);
        queryFields = fields as Map<string, QueryFieldType>;
      }
      const audit = op.audit ?? (mod.auditCommands && op.kind === 'command');
      const redacted = op.redact.length === 0 ? sensitive : new Set([...sensitive, ...op.redact]);
      operations.push({ def: op, module: id, fullName, method, path, audit, sensitive: redacted, queryFields });
    }

    const eventLocal = new Set<string>();
    for (const ev of mod.events) {
      claim(ev, 'event', ev.name, id);
      if (eventLocal.has(ev.name)) fail(`duplicate event ${id}.${ev.name} in module ${id}`);
      eventLocal.add(ev.name);
      eventNames.set(ev, `${id}.${ev.name}`);
    }

    const jobLocal = new Set<string>();
    for (const job of mod.jobs) {
      claim(job, 'job', job.name, id);
      if (jobLocal.has(job.name)) fail(`duplicate job ${id}.${job.name} in module ${id}`);
      jobLocal.add(job.name);
      jobNames.set(job, `${id}.${job.name}`);
      jobsByName.set(`${id}.${job.name}`, job);
    }
    handlerLists.push({ mod, handlers: mod.handlers });
  }

  const handlers = new Map<EventDefinition, HandlerRegistration[]>();
  for (const { mod, handlers: list } of handlerLists) {
    for (const h of list) {
      if (!eventNames.has(h.event)) fail(`module ${mod.id}: a handler is registered for event "${h.event.name}", which no module lists in its events`);
      const arr = handlers.get(h.event) ?? [];
      arr.push(h);
      handlers.set(h.event, arr);
    }
  }

  const registry: Registry = { app, operations, entities, config, eventNames, handlers, jobNames, jobsByName };
  cache.set(app, registry);
  return registry;
}

/** Every entity table of the app by table name, for the generated drizzle-kit barrel. */
export function entityTables(app: AppDefinition): Record<string, object> {
  return Object.fromEntries(assemble(app).entities.map((e) => [e.tableName, e.table]));
}
