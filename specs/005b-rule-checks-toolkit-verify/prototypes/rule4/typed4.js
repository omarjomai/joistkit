// PROBE (spec 005, rule 4), mechanism 2, fourth version (typed3 plus the own-connection import check): an ESLint rule WITH type information
// (typescript-eslint parser services). Compared with typed.js it also
//   - reports any call that RETURNS a table (pgTable, alias, a getter): tables come from
//     <entity>.table only, so a second table object for the same database table cannot be made;
//   - checks itself on every server/schema.ts (canary): an entity whose `tenant` flag is not a
//     literal, or whose table type the rule cannot classify, is a finding (fail closed);
//   - matches table names in SQL text without regard to case.
// It fails closed on types: an expression whose type is a Drizzle table may only (a) be the object
// of a property read (a column), or (b) have the type of a non-tenant entity table.
import ts from 'typescript';

const snake = (s) => s.replace(/-/g, '_');
const factsByProgram = new WeakMap();

const prop = (checker, type, name) => {
  const symbol = type?.getProperty(name);
  return symbol ? checker.getTypeOfSymbol(symbol) : undefined;
};
const literalOf = (type) => (type?.isStringLiteral() ? type.value : type?.intrinsicName === 'true' ? true : type?.intrinsicName === 'false' ? false : undefined);

/** 'tenant' | 'unknown' | 'plain' | null (not a table). */
function classify(checker, type) {
  const parts = type.isUnion() ? type.types : [type];
  let worst = null;
  for (const t of parts) {
    if (t.flags & ts.TypeFlags.Any || !t.getProperty('_') || !t.getProperty('$inferSelect') || !t.getProperty('$inferInsert')) continue;
    const brand = literalOf(prop(checker, prop(checker, t, '_'), 'brand'));
    if (brand !== 'Table') continue;
    if (t.getProperty('organizationId')) return 'tenant';
    worst = t.getProperty('id') ? (worst ?? 'plain') : 'unknown';
  }
  return worst;
}

/** Tenant table names and canary failures, from what the modules' server/schema.ts files export. */
function facts(program, checker) {
  if (factsByProgram.has(program)) return factsByProgram.get(program);
  const names = [];
  const canary = new Map(); // schema file -> [{ name, why }]
  for (const sf of program.getSourceFiles()) {
    if (!/\/apps\/api\/src\/[^/]+\/server\/schema\.ts$/.test(sf.fileName)) continue;
    const moduleSymbol = checker.getSymbolAtLocation(sf);
    for (const exported of moduleSymbol ? checker.getExportsOfModule(moduleSymbol) : []) {
      const type = checker.getTypeOfSymbol(exported);
      if (literalOf(prop(checker, type, 'type')) !== 'entity') continue;
      const tenant = literalOf(prop(checker, type, 'tenant'));
      const tableType = prop(checker, type, 'table');
      const kind = tableType ? classify(checker, tableType) : null;
      const moduleId = literalOf(prop(checker, type, 'module'));
      const name = literalOf(prop(checker, type, 'name'));
      const problems = [];
      if (tenant === undefined) problems.push('its tenant flag is not a literal true or false');
      if (typeof moduleId !== 'string' || typeof name !== 'string') problems.push('its module or name is not a literal string');
      if (tenant === true && kind !== 'tenant') problems.push('its table type does not show the organization column');
      if (tenant === false && kind !== 'plain') problems.push('its table type is not recognised as a table');
      if (problems.length) canary.set(sf.fileName, [...(canary.get(sf.fileName) ?? []), { name: exported.getName(), why: problems.join('; ') }]);
      if (tenant !== false && typeof moduleId === 'string' && typeof name === 'string') names.push(`${snake(moduleId)}_${snake(name)}`);
    }
  }
  const result = { names, canary };
  factsByProgram.set(program, result);
  return result;
}

const isBindingName = (node) => {
  const p = node.parent;
  return (
    (p.type === 'VariableDeclarator' && p.id === node) ||
    (p.type === 'Property' && (p.parent.type === 'ObjectPattern' || (p.key === node && !p.computed))) ||
    (p.type === 'MemberExpression' && p.property === node && !p.computed) ||
    p.type === 'ImportSpecifier' || p.type === 'ImportDefaultSpecifier' || p.type === 'ImportNamespaceSpecifier' || p.type === 'ExportSpecifier' ||
    ((p.type === 'ArrowFunctionExpression' || p.type === 'FunctionDeclaration' || p.type === 'FunctionExpression') && p.params.includes(node)) ||
    p.type === 'AssignmentPattern' || p.type === 'RestElement' || p.type === 'ArrayPattern'
  );
};

const isFixedText = (arg) => Boolean(arg) && ((arg.type === 'Literal' && typeof arg.value === 'string') || (arg.type === 'TemplateLiteral' && arg.expressions.length === 0));
const isWrapper = (n) => n.type === 'TSAsExpression' || n.type === 'TSNonNullExpression' || n.type === 'TSSatisfiesExpression';

export const typedRule4 = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      tenant: 'rule 4: a tenant table ({{text}}) is reached outside ctx.tenant(entity). Use tenant(entity).list/get/insert/update/remove; only its columns (<entity>.table.<column>) may be named.',
      unknown: 'rule 4: this table ({{text}}) cannot be shown to be a non-tenant table. Name it as <entity>.table, or reach tenant data through ctx.tenant(entity).',
      created: 'rule 4: module code must not make its own table object ({{text}}); tables come from defineEntity in server/schema.ts and are named as <entity>.table.',
      sqlName: 'rule 4: raw SQL names the tenant table "{{table}}". Reach it through ctx.tenant(entity).',
      sqlBracket: 'rule 4: this raw SQL closes a bracket it did not open, which can cut off the organization filter that tenant(entity) adds.',
      sqlDynamic: 'rule 4: SQL text built at run time cannot be checked for tenant tables; sql.raw, sql.identifier and execute need one string literal, or the sql`...` tag with <entity>.table.<column>.',
      ownConnection: 'rule 4: module code must not open its own database connection (import of "{{source}}"); use the handler context (tenant, db).',
      canary: 'rule 4: cannot check entity "{{name}}": {{why}}.',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices;
    if (!services?.program) throw new Error('codebase/rule-4-tenant-access needs type information (parserOptions.projectService)');
    const checker = services.program.getTypeChecker();
    const { names, canary } = facts(services.program, checker);
    const nameRegex = names.length ? new RegExp(`(^|[^A-Za-z0-9_])(${names.join('|')})(?![A-Za-z0-9_])`, 'i') : null;
    const text = (node) => context.sourceCode.getText(node).replace(/\s+/g, ' ').slice(0, 60);
    const checkText = (node, value) => {
      const m = nameRegex?.exec(value);
      if (m) context.report({ node, messageId: 'sqlName', data: { table: m[2].toLowerCase() } });
    };
    return {
      Program(node) {
        const file = context.filename.split('\\').join('/');
        for (const [schemaFile, problems] of canary) {
          if (schemaFile.toLowerCase() !== file.toLowerCase()) continue;
          for (const p of problems) context.report({ node, messageId: 'canary', data: p });
        }
      },
      ':expression'(node) {
        if (node.type === 'Literal' || node.type === 'TemplateLiteral' || node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression' || node.type === 'ObjectExpression') return;
        if (node.type === 'Identifier' && isBindingName(node)) return;
        const parent = node.parent;
        // Type positions (annotations, typeof queries) are not values.
        if (parent.type.startsWith('TS') && !(isWrapper(parent) && parent.expression === node)) return;
        const isCall = node.type === 'CallExpression' || node.type === 'NewExpression';
        // The object of a property read: the read itself is checked as its own expression.
        if (!isCall && parent.type === 'MemberExpression' && parent.object === node) return;
        // A cast or "!" around an expression that is already reported adds nothing.
        if (isWrapper(node) && ['tenant', 'unknown'].includes(classify(checker, services.getTypeAtLocation(node.expression)))) return;
        const kind = classify(checker, services.getTypeAtLocation(node));
        if (kind === 'tenant' || kind === 'unknown') context.report({ node, messageId: kind, data: { text: text(node) } });
        else if (kind === 'plain' && isCall && !node.arguments.some((a) => classify(checker, services.getTypeAtLocation(a)) === 'plain')) context.report({ node, messageId: 'created', data: { text: text(node) } });
      },
      // <x>.table typed any, unknown or never (a cast took the type away): fail closed.
      'MemberExpression[property.name="table"], MemberExpression[property.value="table"]'(node) {
        if (node.parent.type === 'MemberExpression' && node.parent.object === node) return;
        if (services.getTypeAtLocation(node).flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never)) context.report({ node, messageId: 'unknown', data: { text: text(node) } });
      },
      // const { table } = entity
      'ObjectPattern > Property'(node) {
        const kind = classify(checker, services.getTypeAtLocation(node.value));
        if (kind === 'tenant' || kind === 'unknown') context.report({ node, messageId: kind, data: { text: text(node) } });
      },
      // sql`...`: the fixed text may not close a bracket it did not open (it would end the scoped filter).
      'TaggedTemplateExpression[tag.name="sql"]'(node) {
        let depth = 0;
        for (const ch of node.quasi.quasis.map((q) => q.value.raw).join(' ')) {
          if (ch === '(') depth++;
          if (ch === ')' && --depth < 0) return void context.report({ node, messageId: 'sqlBracket' });
        }
      },
      // sql.raw(x), sql.identifier(x): x must be one string literal (the name scan below reads it).
      'CallExpression[callee.object.name="sql"][callee.property.name=/^(raw|identifier)$/]'(node) {
        if (!isFixedText(node.arguments[0]) || node.arguments.length !== 1) context.report({ node, messageId: 'sqlDynamic' });
      },
      // <db>.execute(x): SQL given as a string must be one string literal too.
      'CallExpression[callee.property.name="execute"]'(node) {
        const arg = node.arguments[0];
        if (arg && !isFixedText(arg) && services.getTypeAtLocation(arg).flags & ts.TypeFlags.StringLike) context.report({ node, messageId: 'sqlDynamic' });
      },
      // Module server code may not import a database driver or the app's connection file (values; types are fine).
      ImportDeclaration(node) {
        if (node.importKind === 'type' || !/\/apps\/api\/src\/[^/]+\/server\//.test(context.filename.split('\\').join('/'))) return;
        const source = String(node.source.value);
        const banned = ['pg', 'postgres', 'drizzle-orm/node-postgres', 'drizzle-orm/postgres-js'].includes(source) || /(^|\/)db(\.js|\.ts)?$/.test(source);
        if (banned && !(node.specifiers.length > 0 && node.specifiers.every((s) => s.importKind === 'type'))) context.report({ node, messageId: 'ownConnection', data: { source } });
      },
      Literal(node) {
        if (typeof node.value === 'string' && node.parent.type !== 'ImportDeclaration') checkText(node, node.value);
      },
      TemplateElement(node) {
        checkText(node, node.value.raw);
      },
    };
  },
};
