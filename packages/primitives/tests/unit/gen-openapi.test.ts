import { describe, expect, it } from 'vitest';
import { assemble } from '../../src/app.js';
import { buildOpenApi, stableJson } from '../../src/gen/openapi.js';
import app from '../fixture/app.ts';

const doc = buildOpenApi(assemble(app)) as { paths: Record<string, Record<string, Record<string, unknown>>>; openapi: string };

describe('OpenAPI description (contracts/http-api.md)', () => {
  it('lists every operation with its operationId, method and path', () => {
    const ops = Object.entries(doc.paths).flatMap(([p, methods]) => Object.entries(methods).map(([m, o]) => `${m.toUpperCase()} ${p} ${o.operationId as string}`));
    expect(ops.sort()).toEqual([
      'GET /api/notes/get-note notes.get-note',
      'GET /api/notes/list-notes notes.list-notes',
      'POST /api/notes/archive-note notes.archive-note',
      'POST /api/notes/create-note notes.create-note',
      'POST /api/notes/import-notes notes.import-notes',
    ]);
    expect(doc.openapi).toBe('3.1.0');
  });

  it('has input and output schemas: query parameters for queries, a JSON body for commands', () => {
    const list = doc.paths['/api/notes/list-notes']?.get as { parameters: { name: string; in: string; required: boolean; schema: { maximum?: number } }[]; responses: Record<string, unknown> };
    expect(list.parameters.map((p) => [p.name, p.in, p.required])).toEqual([['limit', 'query', false], ['offset', 'query', false]]);
    expect(list.parameters[0]?.schema.maximum).toBe(100);
    const create = doc.paths['/api/notes/create-note']?.post as { requestBody: { content: { 'application/json': { schema: { required: string[] } } } }; responses: { '200': { content: { 'application/json': { schema: { properties: Record<string, unknown> } } } } } };
    expect(create.requestBody.content['application/json'].schema.required).toEqual(['title', 'slug']);
    const outProps = Object.keys(create.responses['200'].content['application/json'].schema.properties);
    expect(outProps).toContain('title');
    expect(outProps).not.toContain('secret');
  });

  it('marks the access rule: x-joist-policy for permissions', () => {
    expect(doc.paths['/api/notes/create-note']?.post?.['x-joist-policy']).toBe('notes.create');
    expect(doc.paths['/api/notes/create-note']?.post?.security).toBeUndefined();
  });

  it('gives public operations security: []', async () => {
    const { defineApp } = await import('../../src/app.js');
    const { defineModule } = await import('../../src/module.js');
    const { defineOperation } = await import('../../src/operation.js');
    const { publicAccess } = await import('../../src/policy.js');
    const { z } = await import('zod');
    const health = defineOperation({ name: 'health', kind: 'query', input: z.object({}), output: z.void(), policy: publicAccess, http: { method: 'GET', path: '/api/health' }, handler: () => {} });
    const d = buildOpenApi(assemble(defineApp({ name: 'p', modules: [defineModule({ id: 'system', operations: [health] })] }))) as typeof doc;
    expect(d.paths['/api/health']?.get).toMatchObject({ operationId: 'system.health', security: [], responses: { '204': { description: 'Done' } } });
  });

  it('is byte-identical across runs, with sorted keys', () => {
    const a = stableJson(buildOpenApi(assemble(app)));
    const b = stableJson(buildOpenApi(assemble(app)));
    expect(a).toBe(b);
    expect(a.indexOf('"components"')).toBeLessThan(a.indexOf('"info"'));
    expect(a.endsWith('}\n')).toBe(true);
  });
});
