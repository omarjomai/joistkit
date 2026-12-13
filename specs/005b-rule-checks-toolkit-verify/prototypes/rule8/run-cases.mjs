// PROBE: runs the case matrix against 0.2.0 (the repository's copy) and the 0.3.0 prototype.
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import oldDs from '../repo/packages/design-system/eslint-config/index.js';
import newDs from '../eslint-config-ds/index.js';
import { cases } from './cases.mjs';

const parser = { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser } };
const linters = {
  old: new ESLint({ overrideConfigFile: true, overrideConfig: [parser, ...oldDs] }),
  new: new ESLint({ overrideConfigFile: true, overrideConfig: [parser, ...newDs.configs] }),
};
const ids = (messages, legacy) => [...new Set(messages.map((m) => (m.ruleId === null ? `PARSE:${m.message}` : legacy ? (m.message.split(':')[0] ?? '') : m.ruleId)))].sort();
let wrongNew = 0;
const rows = [];
for (const [kind, label, code, expected] of cases) {
  const filePath = kind === 'css' ? 'probe.css' : 'page.tsx';
  const [o] = await linters.old.lintText(code, { filePath });
  const [n] = await linters.new.lintText(code, { filePath });
  const oldIds = o ? ids(o.messages, true) : ['(not linted)'];
  const newIds = ids(n.messages, false);
  const ok = JSON.stringify(newIds) === JSON.stringify(expected);
  if (!ok) wrongNew++;
  rows.push(`${ok ? 'ok  ' : 'FAIL'} | ${label.padEnd(52)} | 0.2.0: ${(oldIds.join(',') || '-').padEnd(40)} | 0.3.0: ${newIds.join(',') || '-'}${ok ? '' : `   (expected ${expected.join(',') || '-'})`}`);
}
console.log(rows.join('\n'));
console.log(`\n${cases.length} cases; prototype differs from expectation in ${wrongNew}`);
process.exitCode = wrongNew === 0 ? 0 : 1;
