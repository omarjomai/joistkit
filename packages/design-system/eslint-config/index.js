// Design-system lint rules (spec 003, contracts/design-system-packages.md, research R10).
// Built only on ESLint's core `no-restricted-syntax`, so no plugin is needed. Each message starts
// with its rule id. Spec 005 owns rule 8 as a verified architecture check and may replace this.
// Known gap (for spec 005): CSS files and style={{...}} objects are not checked.
//
// Usage in an app's eslint.config.js (scope it to the web sources):
//   import ds from '@joistkit/eslint-config-ds';
//   export default [...ds.map((c) => ({ ...c, files: ['apps/web/src/**/*.{ts,tsx}'] }))];

// esquery regex literals cannot contain "/", so the patterns below avoid it.
const HEX = String.raw`/(^|[^\w&#])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/`;
const ARBITRARY = String.raw`/(^|\s)[!\w:-]*-\[[^\]\s]+\]/`;
const PHYSICAL = String.raw`/(^|\s)([\w-]+:)*!?-?(ml-|mr-|pl-|pr-|left-|right-|scroll-ml-|scroll-mr-|scroll-pl-|scroll-pr-|text-left(?![\w-])|text-right(?![\w-])|border-l(?![a-km-z])|border-r(?![a-qs-z])|rounded-l(?![a-km-z])|rounded-r(?![a-qs-z]))/`;

const message = {
  hex: 'ds/no-hex-color: use a design-system color token (for example text-primary or bg-surface), not a hex value.',
  arbitrary: 'ds/no-arbitrary-value: use a design-system token or scale value, not an arbitrary value in brackets.',
  physical:
    'ds/no-physical-direction: use logical utilities (ms-/me-/ps-/pe-/start-/end-/text-start/text-end/border-s/border-e/rounded-s/rounded-e), not left/right.',
};

const restrict = (regex, msg) => [
  { selector: `Literal[value=${regex}]`, message: msg },
  { selector: `TemplateElement[value.raw=${regex}]`, message: msg },
];

/** @type {import('eslint').Linter.Config[]} */
const config = [
  {
    name: '@joistkit/eslint-config-ds',
    files: ['**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...restrict(HEX, message.hex),
        ...restrict(ARBITRARY, message.arbitrary),
        ...restrict(PHYSICAL, message.physical),
      ],
    },
  },
];

export default config;
