// joist-check silencing: a marker or comment that switches a check off is itself a violation
// (FR-017). The duplication tool's ignore markers cannot be disabled by configuration, and a
// scan-ignore file in a subfolder hides files from the security scan, so this program searches
// for both, and for the scanner's ignore comments. ESLint reads the config file nearest to each
// linted file, so a lint config in a subfolder would replace the app's rules there: it is reported
// too. Exceptions belong in the app's check
// configuration (.jscpd.json, the root scan-ignore file, eslint.config.js), where review sees them.
// The texts searched for are built from pieces, so no file of this package holds one.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const DUPLICATION_MARKER = new RegExp(['js', 'cpd', ':', '\\s*', 'ignore'].join(''), 'i');
// The scanner's ignore word, long or short, as a word of its own. A leading "-" is left out: the
// scanner's own flag that disables these comments ends in the same word.
const SCAN_COMMENT = new RegExp(`(^|[^a-z0-9-])${['no', 'sem'].join('')}(${['gr', 'ep'].join('')})?([^a-z0-9]|$)`, 'i');
const IGNORE_FILE = ['.sem', 'grep', 'ignore'].join('');

// Build output and installs are skipped at any depth; the vendored packages only at the app root,
// since a module folder that happens to be named "vendor" is app code.
const SKIP_FOLDERS = new Set(['node_modules', 'dist', '.joist', '.git', 'playwright-report', 'test-results']);
const SKIP_FILES = new Set(['pnpm-lock.yaml', 'config/semgrep-rules.yml']);
const SKIP_ROOT_FOLDERS = new Set(['vendor']);
const LINT_CONFIG = /^eslint\.config\.(js|mjs|cjs|ts|mts|cts)$/;

export async function check({ root }) {
  const findings = [];
  const add = (code, file, line, message) => findings.push({ rule: 'silencing', code, file, line, message });
  const walk = (rel) => {
    for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const file = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!SKIP_FOLDERS.has(entry.name) && !(rel === '' && SKIP_ROOT_FOLDERS.has(entry.name))) walk(file);
        continue;
      }
      if (!entry.isFile() || SKIP_FILES.has(file)) continue;
      if (entry.name === IGNORE_FILE) {
        if (rel !== '') add('scan-ignore-file', file, 1, 'A scan-ignore file in a subfolder hides files from the security scan; only the one at the app root is check configuration.');
        continue;
      }
      if (rel !== '' && LINT_CONFIG.test(entry.name)) {
        add('lint-config-file', file, 1, 'A lint config file in a subfolder replaces the app\'s lint rules for the files below it; only eslint.config.js at the app root is check configuration.');
        continue;
      }
      // latin1 keeps every byte, so a file in any encoding can be searched line by line.
      const lines = readFileSync(path.join(root, file), 'latin1').split(/\r?\n/);
      lines.forEach((text, index) => {
        if (DUPLICATION_MARKER.test(text)) add('duplication-ignore-marker', file, index + 1, 'This marker switches the duplication check off for a block; remove it, or exclude the file in .jscpd.json with a reason.');
        if (SCAN_COMMENT.test(text)) add('security-ignore-comment', file, index + 1, 'This comment switches the security scan off for a line; remove it, or exclude the path in the root scan-ignore file with a reason.');
      });
    }
  };
  walk('');
  return { findings };
}
