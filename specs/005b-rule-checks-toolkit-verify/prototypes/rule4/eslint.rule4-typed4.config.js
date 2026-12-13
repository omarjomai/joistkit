// PROBE: the candidate final shape. The typed rule-4 rule on the API source, inline ESLint comments
// switched off there (FR-017), exceptions from the check configuration file, and two supports:
// module server code may not open its own database connection, and values typed `any` may not flow
// on (typescript-eslint's no-unsafe-* rules), so a table cannot be hidden behind `any`.
import { readFileSync } from 'node:fs';
import base from './eslint.config.js';
import { typedRule4 } from './tools/rule4/typed4.js';

const { exceptions } = JSON.parse(readFileSync(new URL('./checks.exceptions.probe.json', import.meta.url), 'utf8'));

export default [
  ...base,
  {
    files: ['apps/api/src/**/*.ts'],
    ignores: ['apps/api/src/generated/**'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    linterOptions: { noInlineConfig: true },
    plugins: { codebase: { rules: { 'rule-4-tenant-access': typedRule4 } } },
    rules: {
      'codebase/rule-4-tenant-access': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
    },
  },
  ...exceptions.map((e) => ({ name: `exception: ${e.reason}`, files: e.files, rules: { [e.rule]: 'off' } })),
];
