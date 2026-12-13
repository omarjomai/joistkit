// arch/no-handwritten-route (rule 5 c, FR-009 c): the only routes are the generated ones, and only
// the server entry uses the HTTP framework. Cases: the prototype matrix, group "r5c-server". Two of
// them are stricter than the prototype's last run, by plan decision D2: the framework import is
// reported inside a module's server folder too (rule 7 reports it as well, from another check).
import { describe, expect, it } from 'vitest';
import { createEslint, eachCase, errors, messages, type Case } from './harness.ts';

const RULE = 'arch/no-handwritten-route';
const at = (...lines: number[]) => lines.map((line) => `${RULE}@${line}`);
const OP = 'apps/api/src/notes/server/operations/x.ts';
const EXTRA = 'apps/api/src/extra.ts';
const ENTRY = 'apps/api/src/main.ts';
const NEST = `declare const nest: { use(...a: unknown[]): void };`;
const EXPRESS_TYPE = `import type { Request } from 'express';\nexport type R = Request;`;
const CREATE_SERVER = `import { createServer } from '@joistkit/primitives';\nexport const s = createServer;`;

const invalid: Case[] = [
  ['a controller in a module: the import and both decorators (seed r5c-controller-in-module)', 'apps/api/src/notes/server/controller.ts', `import { Controller, Get } from '@nestjs/common';\n@Controller('extra')\nexport class Extra {\n  @Get()\n  list() {\n    return [];\n  }\n}`, at(1, 2, 4)],
  ['an express router outside the entry', EXTRA, `import express from 'express';\nexport const router = express.Router();\nrouter.get('/api/extra', (_req, res) => res.json([]));\nrouter.route('/api/x');`, at(1, 3, 4)],
  ["a type-only framework import in a module's server folder (D2)", OP, EXPRESS_TYPE, at(1)],
  ['a type-only framework import in a module file outside server/', 'apps/api/src/notes/helpers.ts', EXPRESS_TYPE, at(1)],
  ['a type-only framework import in a composition file', 'apps/api/src/config.ts', EXPRESS_TYPE, at(1)],
  ['createServer of the primitives in an operation', OP, CREATE_SERVER, at(1)],
  ['createServer of the primitives in a composition file', EXTRA, CREATE_SERVER, at(1)],
  ['a path as text, template, regular expression and list', OP, `declare const r: { get(...a: unknown[]): void };\nr.get('/api/extra', () => 1);\nr.get(\`/api/\${1}\`, () => 1);\nr.get(/^\\/api/, () => 1);\nr.get(['/a', '/b'], () => 1);`, at(2, 3, 4, 5)],
  ["Node's own HTTP server", EXTRA, `import { createServer } from 'node:http';\nexport const s = createServer();`, at(1)],
  ['another framework', EXTRA, `import { Hono } from 'hono';\nexport const app = new Hono();\napp.post('/api/extra', (c) => c.json({}));`, at(1, 3)],
  ['a test file beside source is not exempt (D17)', 'apps/api/src/notes/server/x.test.ts', CREATE_SERVER, at(1)],
  // the server entry
  ['entry: a route on the raw server (seed r5c-route-in-entry)', ENTRY, `import { createServer } from '@joistkit/primitives';\ndeclare const app: never, db: never;\nconst nest = await createServer(app, { db });\nnest.getHttpAdapter().get('/api/extra', (_req: unknown, res: { json(x: unknown): void }) => res.json({}));`, at(4, 4)],
  ['entry: a middleware mounted on a path', ENTRY, `${NEST}\nnest.use('/api/extra', (_req: unknown, res: { json(x: unknown): void }) => res.json({}));`, at(2)],
  ['entry: value imports of the framework', ENTRY, `import express from 'express';\nimport { NestFactory } from '@nestjs/core';\nexport const a = [express, NestFactory];`, at(1, 2)],
  ['entry: a value beside a type in one import', ENTRY, `import { type Request, Router } from 'express';\nexport const r: Request | undefined = undefined;\nexport const x = Router();`, at(1)],
  ['entry: a verb call with a handler and a path held in a variable', ENTRY, `declare const nest: { use(...a: unknown[]): void }, PATH: string;\nnest.get(PATH, () => 1);`, at(2)],
  ['entry: a middleware that answers a path itself (seed r5c-answer-in-entry-middleware)', ENTRY, `${NEST}\nnest.use((req: { path: string }, res: { json(x: unknown): void }, next: () => void) => {\n  if (req.path === '/api/extra') return res.json({});\n  next();\n});`, at(3)],
  ['entry: a chained answer', ENTRY, `${NEST}\ntype Res = { status(n: number): { json(x: unknown): void } };\nnest.use((_req: unknown, res: Res) => res.status(404).json({}));`, at(3)],
  ['entry: middlewares declared by name in the entry', ENTRY, `${NEST}\ntype Res = { send(x: unknown): void; end(x: unknown): void };\nfunction extra(req: { path: string }, res: Res, next: () => void) {\n  if (req.path === '/api/extra') return res.send('x');\n  next();\n}\nconst other = (_req: unknown, res: Res) => {\n  res.end('x');\n};\nnest.use(extra);\nnest.use(other);`, at(4, 8)],
];

const valid: Case[] = [
  ['text that is not a path is not a route', OP, `declare const cache: { put(k: string, v: number): void }, stripe: { customers: { get(id: string, o: object): unknown } };\ncache.put('k', 1);\nexport const c = stripe.customers.get('cus_1', {});`, []],
  ['maps, headers and the database are not routers', OP, `declare const db: any, m: Map<string, number>, h: Headers, note: unknown;\nexport const a = db.delete(note);\nexport const b = m.get('k');\nexport const c = h.get('x-id');\nexport const d = db.select().from(note);\nexport const e = m.delete('/k');`, []],
  ['entry: createServer, static files and a pass-through middleware', ENTRY, `import { createServer } from '@joistkit/primitives';\nimport type { NextFunction, Request, Response } from 'express';\ndeclare const app: never, db: never;\nconst nest = await createServer(app, { db });\nnest.useStaticAssets('dist', { index: false });\nnest.use((req: Request, res: Response, next: NextFunction) => next());\nawait nest.listen(3000, '0.0.0.0');`, []],
  ['entry, residual gap: a middleware from another file or built by a call', ENTRY, `declare const nest: { use(...a: unknown[]): void }, answer: unknown;\nnest.use(answer);`, []],
  ['entry: logging, headers and the web app fallback are not answers', ENTRY, `${NEST}\ntype Res = { on(e: string, f: () => void): void; setHeader(k: string, v: string): void; sendFile(p: string): void };\nnest.use((req: { path: string }, res: Res, next: () => void) => {\n  res.on('finish', () => console.log(req.path));\n  res.setHeader('x-frame-options', 'DENY');\n  if (req.path === '/') return res.sendFile('index.html');\n  next();\n});`, []],
  ['a test in the API test folder reaches the raw server', 'apps/api/test/health.test.ts', `declare const nest: { getHttpServer(): { address(): unknown } };\nexport const a = nest.getHttpServer().address();`, []],
  ["a test in a module's tests folder builds a server", 'apps/api/src/notes/tests/integration/x.test.ts', `import { createServer } from '@joistkit/primitives';\nimport type { Request } from 'express';\nexport const a: Request | undefined = undefined;\nexport const s = createServer;`, []],
];

describe('arch/no-handwritten-route (rule 5 c)', () => {
  describe('fails', () => eachCase(invalid));
  describe('passes', () => eachCase(valid));

  it('says what was found, and starts with the rule', async () => {
    expect(await messages(EXTRA, `import express from 'express';\nexport const router = express.Router();\nrouter.get('/api/extra', () => 1);`)).toEqual([
      "rule 5: only the server entry may use the HTTP framework; 'express' is imported here. Routes come from operations (defineOperation).",
      'rule 5: hand-written route (.get(path, handler)); the only routes are the generated ones. Write an operation (defineOperation).',
    ]);
    expect(await messages(ENTRY, `import express from 'express';\nexport const a = express;`)).toEqual([
      "rule 5: the server entry may import only types from 'express'; the server is built by createServer, and routes come from operations.",
    ]);
  });

  it('takes more framework names from the "frameworks" option', async () => {
    const eslint = createEslint({ after: [{ files: ['apps/api/src/**/*.ts'], ignores: [ENTRY], rules: { [RULE]: ['error', { frameworks: ['@acme/http'] }] } }] });
    expect(await errors(EXTRA, `import { serve } from '@acme/http/server';\nexport const s = serve;`, eslint)).toEqual(at(1));
    expect(await errors(EXTRA, `import { serve } from '@acme/http/server';\nexport const s = serve;`)).toEqual([]);
  });
});
