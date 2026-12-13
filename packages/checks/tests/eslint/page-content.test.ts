// arch/page-content (rule 6, FR-010): a page file holds only page definitions, and a slot file only
// slot fills and the small components they show. Cases: the prototype matrix, groups "pages",
// "slots" and the rule 6 half of "locations".
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createEslint, eachCase, errors, messages, type Case } from './harness.ts';

const RULE = 'arch/page-content';
const at = (...lines: number[]) => lines.map((line) => `${RULE}@${line}`);
const PAGE = 'apps/web/src/notes/web/pages/bad.tsx';
const SLOTS = 'apps/web/src/notes/web/slots.tsx';
const LIST = `import { defineListPage } from '@joistkit/web-primitives';`;
const SLOT = `import { slot } from '@joistkit/web-primitives';`;
const A_PAGE = `export const a = defineListPage({ id: 'a' } as never);`;
/** A fill component of `lines` lines in a slot file. */
const component = (lines: number) => `${SLOT}\nfunction Big() {\n${'  void 0;\n'.repeat(lines - 3)}  return <p />;\n}\nexport const fills = [slot({} as never, Big as never)];`;

const invalid: Case[] = [
  ['page: constants, functions, classes and statements of its own', PAGE, `${LIST}\nconst TAX = 0.2;\nfunction total(rows: number[]) {\n  return rows.reduce((a, b) => a + b * TAX, 0);\n}\n${A_PAGE}\nexport class Helper {}\nconsole.log(total([1]));\nexport const notAPage = { id: 1 };`, at(2, 3, 7, 8, 9)],
  ['page: a component with markup', PAGE, `${LIST}\n${A_PAGE}\nexport function Panel() {\n  return (\n    <div>\n      <b>x</b>\n    </div>\n  );\n}`, at(3, 5)],
  ['page: a look-alike primitive from another package', PAGE, `import { defineListPage } from 'somewhere-else';\nexport const a = defineListPage({ id: 'a' });`, at(2)],
  ['page: a server primitive', PAGE, `import { defineOperation } from '@joistkit/primitives';\n${LIST}\n${A_PAGE}\nexport const op = defineOperation({} as never);`, at(4)],
  ['page: a slot fill', 'apps/web/src/notes/web/pages/p.tsx', `import { defineDetailPage, slot } from '@joistkit/web-primitives';\nexport const detail = defineDetailPage({} as never);\nexport const fill = slot(detail.slots.sidebar, (() => null) as never);`, at(3)],
  ['page: logic of its own (seed r6-logic-in-page)', 'apps/web/src/notes/web/pages/new-note.tsx', `import { defineFormPage } from '@joistkit/web-primitives';\n\n// SEED rule 6\nfunction slugOf(title: string) {\n  return title.toLowerCase().replaceAll(' ', '-');\n}\nvoid slugOf;\n\nexport const newNote = defineFormPage({ id: 'notes.new' } as never);`, at(4, 7)],
  ['page: a test file beside the pages is a page file (D17)', 'apps/web/src/notes/web/pages/notes-list.test.tsx', `import { expect, it } from 'vitest';\nit('x', () => expect(1).toBe(1));`, at(2)],
  ['slots: constants, functions, classes and values that are not fills', SLOTS, `${SLOT}\nconst RATE = 0.2;\nfunction priceWithTax(n: number) {\n  return n * (1 + RATE);\n}\nlet counter = 0;\nexport class Thing {}\nexport const fills = [slot({} as never, (() => null) as never)];\nexport const total = priceWithTax(counter++);`, at(2, 3, 6, 7, 9)],
  ['slots: a component of 33 lines', SLOTS, component(33), at(2)],
  ['slots: a component of 31 lines', SLOTS, component(31), at(2)],
  ['slots: a page definition', SLOTS, `import { defineDetailPage, slot } from '@joistkit/web-primitives';\nconst detail = defineDetailPage({} as never);\nexport const fills = [slot(detail.slots.sidebar, (() => null) as never)];`, at(2)],
];

const valid: Case[] = [
  ['page: definitions only, with a renamed import and a default export', 'apps/web/src/notes/web/pages/ok.tsx', `import { defineListPage as page, defineFormPage } from '@joistkit/web-primitives';\nexport const a = page({ id: 'a' } as never);\nexport default defineFormPage({ then: (n: never) => n } as never);`, []],
  ['slots: fills, a fill kept in a constant, and small components', SLOTS, `import { slot, type SlotProps } from '@joistkit/web-primitives';\nimport { noteDetail } from './pages/note-detail.tsx';\nfunction SlugPanel({ record }: SlotProps<typeof noteDetail.slots.sidebar>) {\n  return <p className="text-sm text-muted">{record.slug}</p>;\n}\nconst Other = () => <p />;\nconst one = slot(noteDetail.slots.sidebar, Other);\nexport const fills = [slot(noteDetail.slots.sidebar, SlugPanel), one];`, []],
  ['slots: a component of 30 lines', SLOTS, component(30), []],
  ['slots: a slot file without markup', 'apps/web/src/notes/web/slots.ts', `${SLOT}\nexport const fills = [slot({} as never, (() => null) as never)];`, []],
  ['code of its own in other web files of a module', 'apps/web/src/notes/web/components/list.tsx', `const TAX = 0.2;\nexport const total = (n: number) => n * TAX;\nexport const List = () => <ul />;`, []],
];

describe('arch/page-content (rule 6)', () => {
  describe('fails', () => eachCase(invalid));
  describe('passes', () => eachCase(valid));

  // The toolkit's own example pages and slot fills (spec 004b), linted as files of an app module.
  const fixture = new URL('../../../web-primitives/tests/fixture/notes/web/', import.meta.url);
  const pages = readdirSync(new URL('pages/', fixture)).map((name) => `pages/${name}`);
  it('finds the three example pages', () => expect(pages.sort()).toEqual(['pages/new-note.tsx', 'pages/note-detail.tsx', 'pages/notes-list.tsx']));
  it.each([...pages, 'slots.tsx'])('passes the example file %s', async (name) => {
    expect(await errors(`apps/web/src/notes/web/${name}`, readFileSync(new URL(name, fixture), 'utf8'))).toEqual([]);
  });

  it('says what was found, and starts with the rule', async () => {
    expect(await messages(PAGE, `${LIST}\nconst TAX = 0.2;\nexport const A = <b>{TAX}</b>;`)).toEqual([
      'rule 6: a page file holds only page definitions (export const x = defineListPage/defineFormPage/defineDetailPage({...})); found VariableDeclaration TAX. Business rules live in operations.',
      'rule 6: a page file holds only page definitions (export const x = defineListPage/defineFormPage/defineDetailPage({...})); found VariableDeclaration A. Business rules live in operations.',
      'rule 6: a page file has no markup of its own; the page pattern renders the page.',
    ]);
    expect(await messages(SLOTS, component(33))).toEqual([
      'rule 6: component Big has 33 lines; a fill component in a slot file has at most 30. Move it to its own web file, and business rules to operations.',
    ]);
    expect(await messages(SLOTS, `${SLOT}\nconst RATE = 0.2;\nexport const fills = [slot({} as never, (() => RATE) as never)];`)).toEqual([
      'rule 6: a slot file holds only slot fills (export const fills = [slot(point, Component)]) and the small components they show; found VariableDeclaration RATE. Business rules live in operations.',
    ]);
  });

  it('needs to be told which kind of file it checks', async () => {
    // A file the recommended list gives no options for: a bare 'error' there is a config error, not a crash.
    const eslint = createEslint({ after: [{ files: ['apps/web/src/extra/*.tsx'], rules: { [RULE]: 'error' } }] });
    await expect(eslint.lintText(A_PAGE, { filePath: 'apps/web/src/extra/p.tsx' })).rejects.toThrow(/arch\/page-content/);
  });
});
