// App name rules (specs/003-app-shell-workspace/data-model.md, "App name"). A valid name works,
// unescaped, as a Windows and Linux folder name, a pnpm package name, a compose project name and an
// image name.

const PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const MAX_LENGTH = 50;
const RESERVED = new Set([
  'joist',
  'node_modules',
  'app',
  'api',
  'web',
  'test',
  'con',
  'prn',
  'aux',
  'nul',
  ...Array.from({ length: 9 }, (_, i) => `com${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `lpt${i + 1}`),
]);

export type NameCheck = { ok: true } | { ok: false; rule: string };

export function validateAppName(name: string): NameCheck {
  if (name.length < 1 || name.length > MAX_LENGTH) {
    return { ok: false, rule: `The app name must be 1–${MAX_LENGTH} characters long.` };
  }
  if (RESERVED.has(name)) {
    return { ok: false, rule: `"${name}" is a reserved name.` };
  }
  if (!PATTERN.test(name)) {
    return {
      ok: false,
      rule: 'The app name must use lowercase letters, digits and single dashes, start with a letter, and not end with a dash.',
    };
  }
  return { ok: true };
}

/** `acme-portal` -> `Acme Portal`. */
export function appTitle(name: string): string {
  return name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
