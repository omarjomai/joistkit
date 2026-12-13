// arch/no-silencing (FR-017): an inline comment must not switch off a check. Cases: the prototype's
// silencing probe (sil-cases.mjs). The recommended config also sets noInlineConfig, so the finding a
// comment tries to hide is still reported next to the comment's own finding. The cases that need the
// design-system or typescript-eslint rules are in plugin.test.ts.
import { describe, expect, it } from 'vitest';
import { DUP_MARKER, eachCase, messages, SCAN_MARKER, type Case } from './harness.ts';

const RULE = 'arch/no-silencing';
const REQUEST = 'arch/no-direct-request';
const WEB = 'apps/web/src/notes/web/x.ts';
const API = 'apps/api/src/notes/server/x.ts';
const FETCH = `export const a = () => fetch('/api/x');`;
const ONE = 'export const a = 1;';

const invalid: Case[] = [
  ['a disable comment for the next line (seed sil-eslint)', WEB, `// eslint-disable-next-line arch/no-direct-request\n${FETCH}`, [`${RULE}@1`, `${REQUEST}@2`]],
  ['a disable comment on the line', WEB, `${FETCH} // eslint-disable-line arch/no-direct-request`, [`${REQUEST}@1`, `${RULE}@1`]],
  ['a disable comment on the line, as a block comment without a rule', WEB, `${FETCH} /* eslint-disable-line */`, [`${REQUEST}@1`, `${RULE}@1`]],
  ['a disable comment for the file', WEB, `/* eslint-disable */\n${FETCH}`, [`${RULE}@1`, `${REQUEST}@2`]],
  ['a disable and an enable comment', WEB, `/* eslint-disable arch/no-direct-request */\n${FETCH}\n/* eslint-enable arch/no-direct-request */`, [`${RULE}@1`, `${REQUEST}@2`, `${RULE}@3`]],
  ['an inline rule configuration', WEB, `/* eslint arch/no-direct-request: "off" */\n${FETCH}`, [`${RULE}@1`, `${REQUEST}@2`]],
  ['a disable comment that hides nothing', WEB, `// eslint-disable-next-line arch/no-direct-request\n${ONE}`, [`${RULE}@1`]],
  ['an enable comment alone', API, `/* eslint-enable */\n${ONE}`, [`${RULE}@1`]],
  ['duplication-ignore markers in line comments (seed sil-jscpd)', API, `// ${DUP_MARKER}-start\n${ONE}\n// ${DUP_MARKER}-end`, [`${RULE}@1`, `${RULE}@3`]],
  ['a duplication-ignore marker in a block comment', API, `/* ${DUP_MARKER}-start */\n${ONE}`, [`${RULE}@1`]],
  ['a security-scan ignore comment at the end of a line (seed sil-semgrep)', API, `export const a = eval; // ${SCAN_MARKER}grep`, [`${RULE}@1`]],
  ['a security-scan ignore comment that names a rule', API, `// ${SCAN_MARKER}grep: javascript.lang.security.detect-eval\n${ONE}`, [`${RULE}@1`]],
  ['the short form of the security-scan ignore comment', API, `${ONE} // ${SCAN_MARKER}`, [`${RULE}@1`]],
  ['a disable comment in a test folder', 'apps/web/test/x.test.tsx', `// eslint-disable-next-line no-console\n${ONE}`, [`${RULE}@1`]],
  ['a disable comment in a generated file', 'apps/web/src/generated/api.ts', `/* eslint-disable */\n${ONE}`, [`${RULE}@1`]],
  ['a disable comment in a file at the app root', 'eslint.config.js', `/* eslint-disable */\n${ONE}`, [`${RULE}@1`]],
];

const valid: Case[] = [
  ['a global comment switches no rule off; the request call is still reported', WEB, `/* global fetch: off */\n${FETCH}`, [`${REQUEST}@2`]],
  ['a line comment that ESLint does not read as a directive', API, `// eslint-disable\n${ONE}`, []],
  ['a block comment that starts with the word global', API, `/* global styles for the whole app */\n${ONE}`, []],
  ['a line comment that starts with the word global', API, `// global state lives in the provider\n${ONE}`, []],
  ['a comment about ESLint', API, `// eslint is configured in eslint.config.js\n${ONE}`, []],
  ['a comment about the security scanner', API, `// the scanner has no semgrep rule for this\n${ONE}`, []],
  ["the scanner's own flag name is not an ignore comment", API, `// the scan runs with --disable-${SCAN_MARKER}, so such comments have no effect\n${ONE}`, []],
  ['the same words in a string', API, `export const text = 'write // eslint-disable-next-line or ${SCAN_MARKER}grep or ${DUP_MARKER}-start in a string';`, []],
  ['type-suppression comments are not silencing (D15)', API, `// @ts-ignore\nexport const a: number = "x";\n// @ts-expect-error -- a reason that is long enough\nexport const b: number = "x";`, []],
];

describe('arch/no-silencing', () => {
  describe('fails', () => eachCase(invalid));
  describe('passes', () => eachCase(valid));

  it('quotes the comment and says where exceptions go', async () => {
    expect(await messages(API, `// eslint-disable-next-line no-console -- ${'a very long reason '.repeat(5)}\n${ONE}`)).toEqual([
      'silencing: ESLint disable comment ("eslint-disable-next-line no-console -- a very long reason a "). Inline comments must not switch off a check; record an exception in the check configuration.',
    ]);
    expect(await messages(API, `/* eslint no-console: "off" */\n${ONE}`)).toEqual([
      'silencing: ESLint inline rule configuration ("eslint no-console: "off""). Inline comments must not switch off a check; record an exception in the check configuration.',
    ]);
    expect(await messages(API, `// ${DUP_MARKER}-end\n${ONE} // ${SCAN_MARKER}grep`)).toEqual([
      `silencing: duplication ignore marker ("${DUP_MARKER}-end"). Inline comments must not switch off a check; record an exception in the check configuration.`,
      `silencing: security-scan ignore comment ("${SCAN_MARKER}grep"). Inline comments must not switch off a check; record an exception in the check configuration.`,
    ]);
  });
});
