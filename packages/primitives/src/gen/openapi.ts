// The OpenAPI 3.1 description of every operation (contracts/http-api.md "API description"),
// from the operations' Zod schemas with z.toJSONSchema. Keys are sorted and indentation is fixed,
// so the same operations always give the same bytes.
import { z } from 'zod';
import type { RegisteredOperation, Registry } from '../app.js';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export function stableJson(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort((v as Record<string, unknown>)[k])]));
    return v;
  };
  return `${JSON.stringify(sort(value), null, 2)}\n`;
}

function jsonSchema(schema: z.ZodType, io: 'input' | 'output'): { [key: string]: Json } {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io, unrepresentable: 'any' }) as { [key: string]: Json };
  return rest;
}

/** An output that accepts `undefined` (z.void(), for example) is answered with 204 and no body. */
const isEmptyOutput = (op: RegisteredOperation) => op.def.output.safeParse(undefined).success;

const ERROR_SCHEMA: Json = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', enum: ['validation', 'unauthenticated', 'forbidden', 'not_found', 'conflict', 'unavailable', 'internal'] },
        message: { type: 'string' },
        retryable: { type: 'boolean' },
        issues: { type: 'array', items: { type: 'object', required: ['path', 'message'], properties: { path: { type: 'string' }, message: { type: 'string' } } } },
      },
    },
  },
};

/** A session-starting operation's token goes to the cookie, never the body (spec 006). */
function withoutSessionToken(op: RegisteredOperation, schema: { [key: string]: Json }): { [key: string]: Json } {
  if (op.def.session !== 'start') return schema;
  const { sessionToken: _token, ...properties } = (schema.properties ?? {}) as { [key: string]: Json };
  const out: { [key: string]: Json } = { ...schema, properties };
  if (Array.isArray(schema.required)) out.required = schema.required.filter((r) => r !== 'sessionToken');
  return out;
}

function operationObject(op: RegisteredOperation): { [key: string]: Json } {
  const out: { [key: string]: Json } = { operationId: op.fullName };
  const policy = op.def.policy;
  if (policy.kind === 'public') out.security = [];
  else out['x-joist-policy'] = policy.kind === 'permission' ? policy.permission : 'signedIn';

  const input = jsonSchema(op.def.input, 'input');
  if (op.queryFields) {
    const props = (input.properties ?? {}) as { [key: string]: Json };
    const required = new Set((input.required ?? []) as string[]);
    const params = Object.keys(props).map((name) => ({ name, in: 'query', required: required.has(name), schema: props[name] as Json }));
    if (params.length > 0) out.parameters = params;
  } else {
    out.requestBody = { required: true, content: { 'application/json': { schema: input } } };
  }

  const responses: { [key: string]: Json } = { default: { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } };
  if (isEmptyOutput(op)) responses['204'] = { description: 'Done' };
  else responses['200'] = { description: 'OK', content: { 'application/json': { schema: withoutSessionToken(op, jsonSchema(op.def.output, 'output')) } } };
  out.responses = responses;
  return out;
}

export function buildOpenApi(registry: Registry): { [key: string]: Json } {
  const paths: { [key: string]: { [key: string]: Json } } = {};
  for (const op of registry.operations) {
    const entry = (paths[op.path] ??= {});
    entry[op.method.toLowerCase()] = operationObject(op);
  }
  return {
    openapi: '3.1.0',
    info: { title: registry.app.name, version: '1' },
    paths,
    components: { schemas: { Error: ERROR_SCHEMA } },
  };
}
