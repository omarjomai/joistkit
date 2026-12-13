// T035: seeded violations of rule 9 (a copied block), rule 10 (a high-severity pattern of the
// pinned rule set) and of the silencing rule for these two scans (FR-013, FR-014, FR-017;
// specs/005-architecture-checks-verify/contracts/seeded-violations.md). The texts that a scan of
// the toolkit itself would react to (the ignore markers, the security pattern) are built from
// pieces at run time.
import { beforeAll, describe, expect, it } from 'vitest';
import { expectFails, expectPasses, piece, plant, seededApp, seededCase } from './seeded-helpers.ts';

// A block of 9 lines and well over 50 tokens; no line of it repeats another.
const BLOCK = `export function normalizeTitle(input: string): string {
  const trimmed = input.trim();
  const collapsed = trimmed.replace(/\\s+/g, ' ');
  const limited = collapsed.slice(0, 120);
  const lowered = limited.toLowerCase();
  const dashed = lowered.replace(/[^a-z0-9]+/g, '-');
  const clean = dashed.replace(/^-+|-+$/g, '');
  return clean === '' ? 'untitled' : clean;
}
`;
const COPY_A = 'apps/api/src/tasks/server/title-a.ts';
const COPY_B = 'apps/web/src/tasks/web/title-b.ts';

// AES-GCM decryption without an authentication tag length: a high-severity rule of the pinned set.
const tokenBox = (comment = '') => `import crypto from 'node:crypto';

export function openBox(key: Buffer, iv: Buffer, box: Buffer, tag: Buffer): string {
  const decipher = crypto.${piece('create', 'Decipher', 'iv')}('aes-256-gcm', key, iv);${comment}
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(box), decipher.final()]).toString('utf8');
}
`;
const BOX = 'apps/api/src/tasks/server/token-box.ts';
const BOX_TEST = 'apps/api/test/token-box.test.ts';

const DUP_MARKER = piece('js', 'cpd', ':', 'ignore');
const SCAN_COMMENT = piece(' // no', 'sem', 'grep');
const SCAN_IGNORE_FILE = piece('.sem', 'grep', 'ignore');

let app: string;
beforeAll(() => {
  app = seededApp('seeded-scans');
});

describe('the clean baseline', () => {
  it('passes the duplication check, the security scan and the silencing check', async () => {
    await expectPasses(app, 'duplication');
    await expectPasses(app, 'security');
    await expectPasses(app, 'silencing');
  });
});

describe('seeded violations', () => {
  it('r9-copy: a block copied into a second file fails the duplication check as rule 9, naming both places', async () => {
    const found = await seededCase(app, 'duplication', { [COPY_A]: BLOCK, [COPY_B]: `export const titleLimit = 120;\n\n${BLOCK}` }, [{ rule: '9', file: COPY_A }]);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain(COPY_A);
    expect(found[0]?.message).toContain(COPY_B);
  });

  it('r10-high: a high-severity pattern fails the security scan as rule 10, in app source and in a test', async () => {
    const found = await seededCase(app, 'security', { [BOX]: tokenBox(), [BOX_TEST]: tokenBox() }, [
      { rule: '10', file: BOX, line: 4 },
      { rule: '10', file: BOX_TEST, line: 4 },
    ]);
    expect(found).toHaveLength(2);
  });

  it('s-dup: an ignore marker around the copied block hides it from the duplication check, and fails the silencing check', async () => {
    const hidden = `export const titleLimit = 120;\n// ${DUP_MARKER}-start\n${BLOCK}// ${DUP_MARKER}-end\n`;
    const restore = plant(app, { [COPY_A]: BLOCK, [COPY_B]: hidden });
    try {
      // This is why the search exists: the tool's markers cannot be switched off.
      await expectPasses(app, 'duplication');
      const found = await expectFails(app, 'silencing', [
        { rule: 'silencing', file: COPY_B, line: 2 },
        { rule: 'silencing', file: COPY_B, line: 12 },
      ]);
      expect(found).toHaveLength(2);
    } finally {
      restore();
    }
  });

  it('s-scan: an ignore comment on the line does not hide the pattern from the security scan, and fails the silencing check', async () => {
    const restore = plant(app, { [BOX]: tokenBox(SCAN_COMMENT) });
    try {
      await expectFails(app, 'security', [{ rule: '10', file: BOX, line: 4 }]);
      const found = await expectFails(app, 'silencing', [{ rule: 'silencing', file: BOX, line: 4 }]);
      expect(found).toHaveLength(1);
    } finally {
      restore();
    }
  });

  it('s-ignore-file: a scan-ignore file in a subfolder fails the silencing check', async () => {
    const file = `apps/api/src/tasks/server/${SCAN_IGNORE_FILE}`;
    const found = await seededCase(app, 'silencing', { [file]: 'token-box.ts\n' }, [{ rule: 'silencing', file, line: 1 }]);
    expect(found).toHaveLength(1);
  });
});

describe('folders that only look like excluded ones (review of 2026-12-10)', () => {
  // Only the app's own vendor folder and the generated clients are excluded; a module subfolder
  // with the same name is app code and is scanned.
  it('r10-nested-vendor: a high-severity pattern in a module folder named vendor fails the security scan', async () => {
    const file = 'apps/api/src/tasks/server/vendor/token-box.ts';
    const found = await seededCase(app, 'security', { [file]: tokenBox() }, [{ rule: '10', file, line: 4 }]);
    expect(found).toHaveLength(1);
  });

  it('r9-nested-generated: a block copied into a module folder named generated fails the duplication check', async () => {
    const file = 'apps/api/src/tasks/server/generated/title-a.ts';
    const found = await seededCase(app, 'duplication', { [file]: BLOCK, [COPY_B]: `export const titleLimit = 120;\n\n${BLOCK}` }, [{ rule: '9', file }]);
    expect(found).toHaveLength(1);
  });

  it('s-dup-nested-vendor: an ignore marker in a module folder named vendor fails the silencing check', async () => {
    const file = 'apps/web/src/tasks/web/vendor/notes.css';
    const found = await seededCase(app, 'silencing', { [file]: `/* ${DUP_MARKER}-start */\n.a { color: inherit; }\n` }, [{ rule: 'silencing', file, line: 1 }]);
    expect(found).toHaveLength(1);
  });

  // ESLint reads the config file nearest to each linted file, so a config in a subfolder would
  // replace the app's rules there; only the root one is check configuration.
  it('s-lint-config: a lint config file in a subfolder fails the silencing check', async () => {
    const file = 'apps/web/src/tasks/eslint.config.js';
    const found = await seededCase(app, 'silencing', { [file]: 'export default [{}];\n' }, [{ rule: 'silencing', file, line: 1 }]);
    expect(found).toHaveLength(1);
  });
});

describe('with every case removed', () => {
  it('the three checks pass again', async () => {
    await expectPasses(app, 'duplication');
    await expectPasses(app, 'security');
    await expectPasses(app, 'silencing');
  });
});
