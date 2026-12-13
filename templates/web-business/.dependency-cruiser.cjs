// Import rules of this app (Joistkit architecture rules 1, 5, 6 and 7), checked by
// `pnpm exec joist-check boundaries` (the "boundaries" entry of joist.checks.json).
// A module is a folder directly under apps/api/src or apps/web/src; `generated/` is not a module,
// and the files directly under src (app.ts, main.ts, main.tsx, pages.ts, ...) are the app's own
// wiring: they assemble the modules and may import their internals.
// Paths are relative to the app root with forward slashes on every operating system.
// An exception goes here, as a `pathNot` on the rule with a comment that says why.
const API_MODULE = '^apps/api/src/(?!generated/)([^/]+)/';
const WEB_MODULE = '^apps/web/src/(?!generated/)([^/]+)/';
// An npm package, installed (node_modules/.../<name>/...) or not resolvable from the importing file
// (the bare name). `@types/<name>` counts as the package.
const pkg = (...names) => `(^|/node_modules/)(@types/)?(${names.join('|')})(/|$)`;

const HTTP_FRAMEWORK = pkg(
  '@nestjs/[^/]+', 'express', 'express-serve-static-core', 'fastify', '@fastify/[^/]+', 'koa', '@koa/[^/]+', 'hono', '@hono/[^/]+',
  'restify', '@hapi/[^/]+', 'polka', 'connect', 'body-parser', 'cors',
);
const UI = pkg('react', 'react-dom', 'react-router', 'react-router-dom', '@tanstack/react-query', '@joistkit/ds-[^/]+', '@joistkit/web-primitives');
const REQUEST_LIBRARIES = pkg('openapi-fetch', 'axios', 'ky', 'got', 'superagent', 'node-fetch', 'cross-fetch', 'undici', 'graphql-request', '@apollo/client', 'socket\\.io-client', 'ws');

module.exports = {
  forbidden: [
    {
      name: 'rule-1-server-module-public-entry',
      comment: 'Rule 1: a module imports another module only through its server/public.ts. Export what is needed from that file, or move the code.',
      severity: 'error',
      from: { path: API_MODULE },
      to: { path: API_MODULE, pathNot: ['^apps/api/src/$1/', '^apps/api/src/[^/]+/server/public\\.ts$'] },
    },
    {
      name: 'rule-1-web-module-public-entry',
      comment: 'Rule 1: a web module imports another module only through its web/public.ts (for example to fill an extension point of its page).',
      severity: 'error',
      from: { path: WEB_MODULE },
      to: { path: WEB_MODULE, pathNot: ['^apps/web/src/$1/', '^apps/web/src/[^/]+/web/public\\.ts$'] },
    },
    {
      name: 'rule-5-web-no-server-source',
      comment: 'Rule 5: web code gets its API types from the generated client (apps/web/src/generated/api.ts), never from server source. This holds for web tests too.',
      severity: 'error',
      from: { path: '^apps/web/' },
      to: { path: ['^apps/api/', '^@app/api(/|$)'] },
    },
    {
      name: 'rule-6-web-module-no-client-values',
      comment: 'Rule 6: business rules live in operations. A web module declares pages and slot fills; it may import types from the generated client, but not its values, so it cannot fetch or reshape data itself.',
      severity: 'error',
      from: { path: WEB_MODULE },
      to: { path: '^apps/web/src/generated/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'rule-6-web-module-no-request-library',
      comment: 'Rule 6: business rules live in operations. A web module does not import a request library; its pages get their data through the page primitives.',
      severity: 'error',
      from: { path: WEB_MODULE },
      to: { path: REQUEST_LIBRARIES },
    },
    {
      name: 'rule-7-server-domain-no-http',
      comment: 'Rule 7: server domain code imports no HTTP framework and no network layer. Operations receive what they need from the handler context.',
      severity: 'error',
      from: { path: API_MODULE },
      to: { path: [HTTP_FRAMEWORK, '^(node:)?(http|https|http2)$', '^apps/api/src/main\\.ts$'] },
    },
    {
      name: 'rule-7-server-domain-no-ui',
      comment: 'Rule 7: server domain code imports no UI library, no design system, no web primitives and no web app source.',
      severity: 'error',
      from: { path: API_MODULE },
      to: { path: [UI, '^apps/web/', '^@app/web(/|$)'] },
    },
  ],
  options: {
    // Packages and build output are recorded as dependencies (so the rules see them) but not read.
    doNotFollow: { path: ['node_modules', '(^|/)dist/'] },
    // Type-only imports count: borrowing a server type in web code is a rule 5 violation.
    tsPreCompilationDeps: true,
    detectProcessBuiltinModuleCalls: true,
    // Resolve packages that only publish an "import" condition in their exports map.
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
  },
};
