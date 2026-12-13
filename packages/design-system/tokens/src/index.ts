// Names of the semantic tokens in tokens.css, for code that needs to refer to a token by name.
export const colorTokens = [
  'surface',
  'surface-muted',
  'text',
  'muted',
  'border',
  'primary',
  'primary-contrast',
  'success',
  'success-surface',
  'danger',
  'danger-surface',
] as const;

export type ColorToken = (typeof colorTokens)[number];

export const radiusTokens = ['control', 'panel'] as const;
