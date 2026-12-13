// Lint for the whole shell. Base: typescript-eslint's recommended rules. The design-system rules
// (ds/no-hex-color, ds/no-arbitrary-value, ds/no-physical-direction; architecture rule 8) apply to
// the web app's source. The architecture rules of the check package come last (arch/*: rule 5,
// rule 6 and "no silencing"); they set only their own rules, so both sets stay active on the same
// files. They also switch inline lint comments off: an exception is a config block in this file,
// after the lists below, that turns a named rule off for named files, with a comment that says why.
import arch from '@joistkit/checks/eslint';
import ds from '@joistkit/eslint-config-ds';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', 'vendor/**', 'playwright-report/**', 'test-results/**', '.joist/**'],
  },
  ...tseslint.configs.recommended,
  ...ds.map((config) => ({ ...config, files: ['apps/web/src/**/*.{ts,tsx}'] })),
  ...arch.configs.recommended,
);
