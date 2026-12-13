// The `arch` lint plugin of @joistkit/checks (spec 005, research R2, plan decisions D2, D14 to D19).
// Plain JavaScript, no build step, no dependency besides the `eslint` peer.
// Rules: no-direct-request (rule 5 b), no-handwritten-route (rule 5 c), no-page-types (rule 5 d),
// page-content (rule 6) and no-silencing (FR-017). Every rule names its architecture rule in
// meta.docs.joistRule (`joist verify` reads it from ESLint's json-with-metadata output) and at
// the start of its messages. The import bans of rules 5 d, 6 and 7 belong to the boundaries check.
//
// Usage: spread the recommended list LAST in the app's eslint.config.js:
//   import arch from '@joistkit/checks/eslint';
//   export default [ ...the app's other configs, ...arch.configs.recommended ];

const isPackage = (source, names) => names.find((n) => source === n || source.startsWith(`${n}/`));
const literalSource = (node) => (node && node.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined);

/** Calls `report(sourceNode, statement)` for every static import, re-export, dynamic import and require. */
function moduleSources(report) {
  return {
    ImportDeclaration: (n) => report(n.source, n),
    ExportNamedDeclaration: (n) => n.source && report(n.source, n),
    ExportAllDeclaration: (n) => report(n.source, n),
    ImportExpression: (n) => literalSource(n.source) && report(n.source, n),
    TSImportEqualsDeclaration: (n) => n.moduleReference.type === 'TSExternalModuleReference' && report(n.moduleReference.expression, n),
    CallExpression: (n) =>
      n.callee.type === 'Identifier' && n.callee.name === 'require' && literalSource(n.arguments[0]) && report(n.arguments[0], n),
  };
}
const merge = (...visitors) => {
  const out = {};
  for (const v of visitors) for (const [k, fn] of Object.entries(v)) out[k] = out[k] ? ((a, b) => (n) => (a(n), b(n)))(out[k], fn) : fn;
  return out;
};

// ---------------------------------------------------------------- rule 5 (b)
const REQUEST_GLOBALS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport'];
const GLOBAL_OBJECTS = ['window', 'globalThis', 'self'];
// A closed list: a library that is not on it passes (option `clients` adds names). openapi-fetch is
// on it so that nobody builds a second client by hand. @tanstack/react-query is not (D19): it
// cannot reach the server without the generated client.
const HTTP_CLIENTS = [
  'axios', 'ky', 'got', 'superagent', 'node-fetch', 'cross-fetch', 'isomorphic-fetch', 'undici', 'ofetch', 'wretch', 'redaxios', 'xior',
  'openapi-fetch', 'openapi-typescript-fetch', '@hey-api/client-fetch', 'graphql-request', '@apollo/client', 'urql', '@urql/core',
  '@trpc/client', 'socket.io-client', 'ws', 'sockjs-client', '@microsoft/signalr', 'pusher-js',
  'http', 'https', 'node:http', 'node:https', 'node:http2', 'node:net',
];

const noDirectRequest = {
  meta: {
    type: 'problem',
    docs: { description: 'Web code reaches the server only through the generated client', joistRule: '5' },
    schema: [{ type: 'object', properties: { clients: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }],
    messages: {
      global: 'rule 5: direct request call ({{name}}); web code reaches the server only through the generated client (createApiClient in generated/api.ts).',
      client: "rule 5: request library '{{name}}'; web code reaches the server only through the generated client (createApiClient in generated/api.ts).",
    },
  },
  create(context) {
    const clients = [...HTTP_CLIENTS, ...(context.options[0]?.clients ?? [])];
    const propName = (n) => (n.computed ? literalSource(n.property) : n.property.type === 'Identifier' ? n.property.name : undefined);
    return merge(
      moduleSources((source) => {
        if (isPackage(source.value, clients)) context.report({ node: source, messageId: 'client', data: { name: source.value } });
      }),
      {
        // Every reference to a request global that is not a local variable of that name.
        'Program:exit'(program) {
          const scope = context.sourceCode.getScope(program);
          const refs = [...scope.through, ...scope.variables.filter((v) => v.defs.length === 0).flatMap((v) => v.references)];
          const seen = new Set();
          for (const ref of refs) {
            const id = ref.identifier;
            if (!REQUEST_GLOBALS.includes(id.name) || seen.has(id)) continue;
            seen.add(id);
            context.report({ node: id, messageId: 'global', data: { name: id.name } });
          }
        },
        MemberExpression(n) {
          if (n.object.type !== 'Identifier') return;
          const name = propName(n);
          if (GLOBAL_OBJECTS.includes(n.object.name) && REQUEST_GLOBALS.includes(name)) {
            context.report({ node: n, messageId: 'global', data: { name: `${n.object.name}.${name}` } });
          } else if (n.object.name === 'navigator' && name === 'sendBeacon') {
            context.report({ node: n, messageId: 'global', data: { name: 'navigator.sendBeacon' } });
          }
        },
        VariableDeclarator(n) {
          if (n.id.type !== 'ObjectPattern' || n.init?.type !== 'Identifier' || !GLOBAL_OBJECTS.includes(n.init.name)) return;
          for (const p of n.id.properties) {
            if (p.type === 'Property' && p.key.type === 'Identifier' && REQUEST_GLOBALS.includes(p.key.name)) {
              context.report({ node: p, messageId: 'global', data: { name: `${n.init.name}.${p.key.name}` } });
            }
          }
        },
      },
    );
  },
};

// ---------------------------------------------------------------- rule 5 (c)
// Lint owns the framework import outside the server entry (D2). Inside a module's server folder the
// boundaries check reports the same import as rule 7; both findings are true.
const HTTP_FRAMEWORKS = [
  'express', '@nestjs', 'fastify', '@fastify', 'koa', '@koa', 'hono', '@hono', 'restify', '@hapi', 'polka', 'connect', 'body-parser', 'cors',
  'http', 'https', 'http2', 'net', 'node:http', 'node:https', 'node:http2', 'node:net', 'ws', 'socket.io',
];
const ROUTE_DECORATORS = [
  'Controller', 'Get', 'Post', 'Put', 'Patch', 'Delete', 'All', 'Options', 'Head', 'Sse', 'Module',
  'WebSocketGateway', 'SubscribeMessage', 'MessagePattern', 'EventPattern', 'Resolver', 'Query', 'Mutation',
];
const VERBS = ['get', 'post', 'put', 'patch', 'delete', 'all', 'options', 'head'];
const RAW_SERVER = ['getHttpAdapter', 'getHttpServer'];
// Response methods that send an answer. sendFile is not listed: the entry's fallback sends the web app's index.html with it.
const SENDS = ['json', 'send', 'end', 'write', 'render', 'redirect', 'jsonp', 'sendStatus', 'download'];

const noHandwrittenRoute = {
  meta: {
    type: 'problem',
    docs: { description: 'Server routes come only from operations; only the server entry uses the HTTP framework', joistRule: '5' },
    schema: [
      {
        type: 'object',
        properties: { entry: { type: 'boolean' }, frameworks: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      framework: "rule 5: only the server entry may use the HTTP framework; '{{name}}' is imported here. Routes come from operations (defineOperation).",
      frameworkValue: "rule 5: the server entry may import only types from '{{name}}'; the server is built by createServer, and routes come from operations.",
      createServer: 'rule 5: createServer is called only in the server entry.',
      decorator: 'rule 5: hand-written route or controller (@{{name}}); the only routes are the generated ones. Write an operation (defineOperation).',
      route: 'rule 5: hand-written route ({{name}}); the only routes are the generated ones. Write an operation (defineOperation).',
      raw: 'rule 5: {{name}}() reaches the HTTP framework behind createServer; routes come from operations (defineOperation).',
      answer: 'rule 5: a middleware in the server entry answers a request itself ({{name}}); the only routes are the generated ones. Write an operation (defineOperation).',
    },
  },
  create(context) {
    const { entry = false, frameworks = [] } = context.options[0] ?? {};
    const all = [...HTTP_FRAMEWORKS, ...frameworks];
    // A route path: '/x', '*', a regular expression, a template that starts with '/', or a list of those.
    const routeText = (s) => typeof s === 'string' && (s.startsWith('/') || s.startsWith('*'));
    const pathLike = (a) =>
      a &&
      ((a.type === 'Literal' && (routeText(a.value) || Boolean(a.regex))) ||
        (a.type === 'TemplateLiteral' && routeText(a.quasis[0].value.cooked)) ||
        (a.type === 'ArrayExpression' && a.elements.length > 0 && a.elements.every(pathLike)));
    const fn = (a) => a && (a.type === 'ArrowFunctionExpression' || a.type === 'FunctionExpression' || a.type === 'FunctionDeclaration');
    /** The function a middleware argument stands for: written in place, or declared by name in this file. */
    const middleware = (arg) => {
      if (fn(arg)) return arg;
      if (arg?.type !== 'Identifier') return undefined;
      for (let scope = context.sourceCode.getScope(arg); scope; scope = scope.upper) {
        const def = scope.set.get(arg.name)?.defs[0]?.node;
        if (def) return fn(def) ? def : def.type === 'VariableDeclarator' && fn(def.init) ? def.init : undefined;
      }
      return undefined;
    };
    /** Reports every call that sends the response (res.json(...), res.status(404).send(...)) in a (req, res, next) function. */
    const reportAnswers = (f) => {
      if (f.params.length < 2 || f.params.length > 3 || f.params[1].type !== 'Identifier') return;
      const res = context.sourceCode.getDeclaredVariables(f).find((v) => v.name === f.params[1].name);
      for (const ref of res?.references ?? []) {
        for (let node = ref.identifier; ; ) {
          const up = node.parent;
          if (up.type === 'MemberExpression' && up.object === node) {
            const name = up.property.type === 'Identifier' && !up.computed ? up.property.name : literalSource(up.property);
            if (SENDS.includes(name) && up.parent.type === 'CallExpression' && up.parent.callee === up) {
              context.report({ node: up.parent, messageId: 'answer', data: { name: `${ref.identifier.name}.${name}` } });
            }
            node = up;
          } else if (up.type === 'CallExpression' && up.callee === node) {
            node = up;
          } else break;
        }
      }
    };
    return merge(
      moduleSources((source, node) => {
        if (isPackage(source.value, all)) {
          if (!entry) return context.report({ node: source, messageId: 'framework', data: { name: source.value } });
          const typeOnly =
            node.type === 'ImportDeclaration' &&
            (node.importKind === 'type' || (node.specifiers.length > 0 && node.specifiers.every((s) => s.type === 'ImportSpecifier' && s.importKind === 'type')));
          if (!typeOnly) context.report({ node: source, messageId: 'frameworkValue', data: { name: source.value } });
        } else if (!entry && source.value === '@joistkit/primitives' && node.type === 'ImportDeclaration') {
          for (const s of node.specifiers) {
            if (s.type === 'ImportSpecifier' && s.imported.name === 'createServer') context.report({ node: s, messageId: 'createServer' });
          }
        }
        return undefined;
      }),
      {
        Decorator(n) {
          const e = n.expression.type === 'CallExpression' ? n.expression.callee : n.expression;
          const name = e.type === 'Identifier' ? e.name : e.type === 'MemberExpression' && e.property.type === 'Identifier' ? e.property.name : undefined;
          if (ROUTE_DECORATORS.includes(name)) context.report({ node: n, messageId: 'decorator', data: { name } });
        },
        CallExpression(n) {
          if (n.callee.type !== 'MemberExpression' || n.callee.computed || n.callee.property.type !== 'Identifier') return;
          const name = n.callee.property.name;
          const [first] = n.arguments;
          const last = n.arguments[n.arguments.length - 1];
          if (RAW_SERVER.includes(name) && n.arguments.length === 0) {
            context.report({ node: n.callee.property, messageId: 'raw', data: { name } });
          } else if (name === 'route' && pathLike(first)) {
            context.report({ node: n, messageId: 'route', data: { name: '.route(path)' } });
          } else if (VERBS.includes(name) && n.arguments.length >= 2 && (pathLike(first) || (entry && fn(last)))) {
            context.report({ node: n, messageId: 'route', data: { name: `.${name}(path, handler)` } });
          } else if (name === 'use' && n.arguments.length >= 2 && pathLike(first)) {
            context.report({ node: n, messageId: 'route', data: { name: '.use(path, handler)' } });
          } else if (name === 'use' && entry) {
            for (const arg of n.arguments) {
              const f = middleware(arg);
              if (f) reportAnswers(f);
            }
          }
        },
      },
    );
  },
};

// ---------------------------------------------------------------- rule 5 (d)
const noPageTypes = {
  meta: {
    type: 'problem',
    docs: { description: 'Page and slot fill files declare no types; API types come from the generated client', joistRule: '5' },
    schema: [{ type: 'object', properties: { inlineObjectTypes: { enum: ['allow', 'forbid'] } }, additionalProperties: false }],
    messages: {
      declared: 'rule 5: {{kind}} {{name}} is declared in a page or slot fill file; types of API data come from the generated client (through the page primitives and SlotProps).',
      inline: 'rule 5: an inline object type in a page or slot fill file; types of API data come from the generated client (through the page primitives and SlotProps).',
    },
  },
  create(context) {
    const declared = (kind) => (n) => context.report({ node: n.id ?? n, messageId: 'declared', data: { kind, name: n.id?.name ?? '' } });
    const visitors = {
      TSInterfaceDeclaration: declared('interface'),
      TSTypeAliasDeclaration: declared('type'),
      TSEnumDeclaration: declared('enum'),
      TSModuleDeclaration: declared('namespace'),
    };
    if ((context.options[0]?.inlineObjectTypes ?? 'forbid') === 'forbid') visitors.TSTypeLiteral = (n) => context.report({ node: n, messageId: 'inline' });
    return visitors;
  },
};

// ---------------------------------------------------------------- rule 6
const PAGE_PRIMITIVES = ['defineListPage', 'defineFormPage', 'defineDetailPage'];
const TYPE_DECLARATIONS = ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration', 'TSEnumDeclaration', 'TSModuleDeclaration'];

const pageContent = {
  meta: {
    type: 'problem',
    docs: { description: 'Page files hold only page definitions; slot files hold only slot fills and their small components', joistRule: '6' },
    // The option is required: the rule must be told which kind of file it checks.
    schema: {
      type: 'array',
      minItems: 1,
      maxItems: 1,
      items: [
        {
          type: 'object',
          properties: { kind: { enum: ['page', 'slots'] }, maxComponentLines: { type: 'integer', minimum: 1 } },
          required: ['kind'],
          additionalProperties: false,
        },
      ],
    },
    messages: {
      page: 'rule 6: a page file holds only page definitions (export const x = defineListPage/defineFormPage/defineDetailPage({...})); found {{what}}. Business rules live in operations.',
      markup: 'rule 6: a page file has no markup of its own; the page pattern renders the page.',
      slots: 'rule 6: a slot file holds only slot fills (export const fills = [slot(point, Component)]) and the small components they show; found {{what}}. Business rules live in operations.',
      large: 'rule 6: component {{name}} has {{lines}} lines; a fill component in a slot file has at most {{max}}. Move it to its own web file, and business rules to operations.',
    },
  },
  create(context) {
    const { kind, maxComponentLines = 30 } = context.options[0];
    const local = new Map(); // local name -> imported primitive name
    const unwrap = (e) => (e && (e.type === 'TSAsExpression' || e.type === 'TSSatisfiesExpression') ? unwrap(e.expression) : e);
    // A primitive is recognised by its import from the web primitives package: a renamed import
    // passes, a look-alike function from another file does not.
    const calls = (e, names) => {
      e = unwrap(e);
      return e?.type === 'CallExpression' && e.callee.type === 'Identifier' && names.includes(local.get(e.callee.name));
    };
    const isFill = (e) => calls(e, ['slot']);
    const fillNames = new Set();
    const isFills = (e) => {
      e = unwrap(e);
      return isFill(e) || (e?.type === 'ArrayExpression' && e.elements.length > 0 && e.elements.every((x) => isFill(x) || (x?.type === 'Identifier' && fillNames.has(x.name))));
    };
    const what = (n) => {
      const d = n.declaration ?? n;
      const name = d.id?.name ?? d.declarations?.[0]?.id?.name;
      return name ? `${d.type} ${name}` : d.type;
    };
    const component = (n) => {
      const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
      if (d?.type === 'FunctionDeclaration' && /^[A-Z]/.test(d.id?.name ?? '')) return { name: d.id.name, node: d };
      if (d?.type === 'VariableDeclaration' && d.kind === 'const' && d.declarations.length === 1) {
        const v = d.declarations[0];
        const init = unwrap(v.init);
        if (v.id.type === 'Identifier' && /^[A-Z]/.test(v.id.name) && (init?.type === 'ArrowFunctionExpression' || init?.type === 'FunctionExpression')) return { name: v.id.name, node: d };
      }
      return undefined;
    };
    const constOf = (n, ok, exportedOnly = true) => {
      const d = n.type === 'ExportNamedDeclaration' ? n.declaration : exportedOnly ? undefined : n;
      return d?.type === 'VariableDeclaration' && d.kind === 'const' && d.declarations.every((v) => ok(v.init));
    };
    const visitors = {
      ImportDeclaration(n) {
        if (n.source.value !== '@joistkit/web-primitives') return;
        for (const s of n.specifiers) if (s.type === 'ImportSpecifier') local.set(s.local.name, s.imported.name);
      },
      'Program:exit'(program) {
        for (const n of program.body) {
          if (n.type === 'ImportDeclaration') continue;
          if (TYPE_DECLARATIONS.includes((n.declaration ?? n).type)) continue; // reported by no-page-types (rule 5)
          if (kind === 'page') {
            const ok = constOf(n, (e) => calls(e, PAGE_PRIMITIVES)) || (n.type === 'ExportDefaultDeclaration' && calls(n.declaration, PAGE_PRIMITIVES));
            if (!ok) context.report({ node: n, messageId: 'page', data: { what: what(n) } });
            continue;
          }
          if (constOf(n, isFills, false)) {
            for (const v of (n.declaration ?? n).declarations) if (v.id.type === 'Identifier') fillNames.add(v.id.name);
            continue;
          }
          if (n.type === 'ExportDefaultDeclaration' && isFills(n.declaration)) continue;
          const c = component(n);
          if (!c) {
            context.report({ node: n, messageId: 'slots', data: { what: what(n) } });
          } else {
            const lines = c.node.loc.end.line - c.node.loc.start.line + 1;
            if (lines > maxComponentLines) context.report({ node: c.node, messageId: 'large', data: { name: c.name, lines, max: maxComponentLines } });
          }
        }
      },
    };
    if (kind === 'page') {
      const markup = (n) => n.parent.type !== 'JSXElement' && n.parent.type !== 'JSXFragment' && context.report({ node: n, messageId: 'markup' });
      visitors.JSXElement = markup;
      visitors.JSXFragment = markup;
    }
    return visitors;
  },
};

// ---------------------------------------------------------------- silencing (FR-017)
// The other tools' markers are spelled in pieces, so no file of the toolkit holds one as plain text.
const DUPLICATION_MARKER = new RegExp(`\\b${['js', 'cpd'].join('')}:ignore-(start|end)\\b`);
// The scanner's ignore word as a word of its own; after a "-" it is the scanner's own flag name, not an ignore comment.
const SCAN_MARKER = new RegExp(`(?<![\\w-])${['no', 'sem'].join('')}(grep)?\\b`);
// [pattern, what, block comments only]. ESLint reads "eslint-disable", "eslint-enable" and "eslint rule: off" only in
// block comments; the -line and -next-line forms also in line comments. A "global" comment switches no rule off.
// Type-suppression comments are not silencing (D15).
const SILENCERS = [
  [/^\s*eslint-disable-(next-line|line)\b/, 'ESLint disable comment', false],
  [/^\s*eslint-(disable|enable)\b/, 'ESLint disable comment', true],
  [/^\s*eslint\s+\S/, 'ESLint inline rule configuration', true],
  [DUPLICATION_MARKER, 'duplication ignore marker', false],
  [SCAN_MARKER, 'security-scan ignore comment', false],
];

const noSilencing = {
  meta: {
    type: 'problem',
    docs: { description: 'Inline comments must not switch off a check', joistRule: 'silencing' },
    schema: [],
    messages: { silenced: 'silencing: {{what}} ("{{text}}"). Inline comments must not switch off a check; record an exception in the check configuration.' },
  },
  create(context) {
    return {
      Program() {
        for (const c of context.sourceCode.getAllComments()) {
          const hit = SILENCERS.find(([re, , blockOnly]) => (!blockOnly || c.type === 'Block') && re.test(c.value));
          if (hit) context.report({ loc: c.loc, messageId: 'silenced', data: { what: hit[1], text: c.value.trim().slice(0, 60) } });
        }
      },
    };
  },
};

// ---------------------------------------------------------------- the plugin and its config list
const plugin = {
  meta: { name: '@joistkit/checks', version: '0.1.0' },
  rules: {
    'no-direct-request': noDirectRequest,
    'no-handwritten-route': noHandwrittenRoute,
    'no-page-types': noPageTypes,
    'page-content': pageContent,
    'no-silencing': noSilencing,
  },
  configs: {},
};

// Globs are relative to the app root. Every script extension is listed, so a .jsx or .mts file cannot slip through.
const X = '{ts,tsx,mts,cts,js,jsx,mjs,cjs}';
const WEB = `apps/web/src/**/*.${X}`;
const API = `apps/api/src/**/*.${X}`;
const ENTRY = 'apps/api/src/main.ts';
// Tests are not app source (spec 005, Edge Cases): the apps' test folders and a module's tests/ folder
// (v1 Spec layout). A test file beside source is app source (D17).
const TESTS = ['apps/*/test/**', 'apps/*/src/*/tests/**'];
const GENERATED = ['apps/*/src/generated/**'];
const block = (name, config) => ({ name: `arch/${name}`, plugins: { arch: plugin }, ...config });

/**
 * The recommended list: every rule as an error for the files it applies to, plus noInlineConfig, so
 * no comment can switch a rule off (the silencing rule included). It sets only `arch/*` rules, so it
 * can never replace a core, typescript-eslint or design-system rule (FR-012). Do not map it to
 * other files: each object carries its own `files` and `ignores`.
 */
plugin.configs.recommended = [
  block('silencing', { linterOptions: { noInlineConfig: true }, rules: { 'arch/no-silencing': 'error' } }),
  block('rule-5-web', { files: [WEB], ignores: [...GENERATED, ...TESTS], rules: { 'arch/no-direct-request': 'error' } }),
  block('rule-5-server', { files: [API], ignores: [ENTRY, ...GENERATED, ...TESTS], rules: { 'arch/no-handwritten-route': 'error' } }),
  block('rule-5-server-entry', { files: [ENTRY], rules: { 'arch/no-handwritten-route': ['error', { entry: true }] } }),
  block('rule-5-6-pages', { files: [`apps/web/src/*/web/pages/*.${X}`], rules: { 'arch/no-page-types': 'error', 'arch/page-content': ['error', { kind: 'page' }] } }),
  block('rule-5-6-slots', {
    files: [`apps/web/src/*/web/slots.${X}`],
    rules: { 'arch/no-page-types': ['error', { inlineObjectTypes: 'allow' }], 'arch/page-content': ['error', { kind: 'slots' }] },
  }),
];

export default plugin;
