// defineModule (spec FR-019, research R9): groups a module's definitions under one id, with a
// configuration schema. Grouping only: manifests, requirements and installation are specs 008–010.
import type { z } from 'zod';
import type { EventDefinition, HandlerRegistration } from './event.js';
import type { JobDefinition } from './job.js';
import type { OperationDefinition } from './operation.js';
import type { PermissionPolicy } from './policy.js';

/** What a module needs from an entity (see entity.ts). */
export interface EntityLike {
  readonly type: 'entity';
  readonly module: string;
  readonly name: string;
  readonly tableName: string;
  readonly tenant: boolean;
  readonly sensitive: readonly string[];
  readonly table: object;
}

export interface ModuleOptions<Id extends string, C extends z.ZodType> {
  /** Kebab-case, unique in the app. */
  id: Id;
  /** Validated at start against the value passed to `.configure(...)`. */
  config?: C;
  /** Every permission this module's operations use, from `can('<id>.<action>')`. */
  policies?: readonly PermissionPolicy[];
  entities?: readonly EntityLike[];
  operations?: readonly OperationDefinition[];
  events?: readonly EventDefinition[];
  handlers?: readonly HandlerRegistration[];
  jobs?: readonly JobDefinition[];
  /** Audit every command of this module unless the operation sets `audit` itself. Default false. */
  auditCommands?: boolean;
}

export interface ModuleDefinition<Id extends string = string, C extends z.ZodType = z.ZodType> {
  readonly type: 'module';
  readonly id: Id;
  readonly config: C | undefined;
  readonly policies: readonly PermissionPolicy[];
  readonly entities: readonly EntityLike[];
  readonly operations: readonly OperationDefinition[];
  readonly events: readonly EventDefinition[];
  readonly handlers: readonly HandlerRegistration[];
  readonly jobs: readonly JobDefinition[];
  readonly auditCommands: boolean;
  /** Supplies the module's configuration; typed by the config schema (misuse case h). */
  configure(value: z.input<C>): ConfiguredModule<Id>;
}

export interface ConfiguredModule<Id extends string = string> {
  readonly type: 'configured-module';
  readonly id: Id;
  readonly module: ModuleDefinition<Id>;
  readonly value: unknown;
}

export function defineModule<const Id extends string, C extends z.ZodType = z.ZodType>(options: ModuleOptions<Id, C>): ModuleDefinition<Id, C> {
  if (!/^[a-z][a-z0-9-]*$/.test(options.id)) throw new Error(`defineModule: id "${options.id}" must be lower-case kebab-case`);
  const mod: ModuleDefinition<Id, C> = Object.freeze({
    type: 'module',
    id: options.id,
    config: options.config,
    policies: options.policies ?? [],
    entities: options.entities ?? [],
    operations: options.operations ?? [],
    events: options.events ?? [],
    handlers: options.handlers ?? [],
    jobs: options.jobs ?? [],
    auditCommands: options.auditCommands ?? false,
    configure: (value: z.input<C>): ConfiguredModule<Id> => Object.freeze({ type: 'configured-module', id: options.id, module: mod, value }),
  });
  return mod;
}
