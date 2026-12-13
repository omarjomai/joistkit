// arch/no-page-types (rule 5 d, FR-009 d): a page or slot fill file declares no types of its own;
// its API types come from the generated client. Cases: the prototype matrix, groups "pages" and
// "slots". Findings of arch/page-content on the same text are listed too, so nothing is hidden.
import { describe, expect, it } from 'vitest';
import { eachCase, messages, type Case } from './harness.ts';

const TYPES = 'arch/no-page-types';
const CONTENT = 'arch/page-content';
const at = (...lines: number[]) => lines.map((line) => `${TYPES}@${line}`);
const PAGE = 'apps/web/src/notes/web/pages/bad.tsx';
const SLOTS = 'apps/web/src/notes/web/slots.tsx';
const LIST = `import { defineListPage } from '@joistkit/web-primitives';`;

const invalid: Case[] = [
  ['an interface, a type alias with an object type, and an enum in a page', PAGE, `${LIST}\ninterface Note {\n  id: string;\n  title: string;\n}\nexport type Row = { id: string };\nenum Kind { A }\nexport const a = defineListPage({ id: 'a' } as never);\nexport const k: Note | Kind | undefined = undefined;`, [...at(2, 6, 6, 7), `${CONTENT}@9`]],
  ['an inline object type in a page', PAGE, `import { defineDetailPage } from '@joistkit/web-primitives';\nexport const a = defineDetailPage({ actions: [{ input: (note: unknown) => ({ id: (note as { id: string }).id }) }] } as never);`, at(2)],
  ['an API type declared in a page (seed r5d-type-in-page)', 'apps/web/src/notes/web/pages/notes-list.tsx', `${LIST}\n\n// SEED rule 5 (d): an API type declared in a page\nexport interface NoteRow {\n  id: string;\n  title: string;\n}\n\nexport const notesList = defineListPage({ id: 'notes.list' } as never);`, at(4)],
  ['a namespace in a page', PAGE, `${LIST}\nexport namespace Api {\n  export const x = 1;\n}\nexport const a = defineListPage({ id: 'a' } as never);`, at(2)],
  ['an interface in a slot file', SLOTS, `import { slot } from '@joistkit/web-primitives';\ninterface Props {\n  record: { slug: string };\n}\nconst P = ({ record }: Props) => <p>{record.slug}</p>;\nexport const fills = [slot({} as never, P)];`, at(2)],
];

const valid: Case[] = [
  ['an inline object type for the props of a fill component in a slot file', SLOTS, `import { slot } from '@joistkit/web-primitives';\nfunction Label({ label }: { label: string }) {\n  return <b>{label}</b>;\n}\nexport const fills = [slot({} as never, Label as never)];`, []],
  ['a page that names a type of the generated client', 'apps/web/src/notes/web/pages/ok.tsx', `import type { paths } from '../../../generated/api.js';\n${LIST}\nexport const a = defineListPage<paths>({ id: 'a' } as never);`, []],
  ['types elsewhere in a web module (FR-009: only page and slot fill files)', 'apps/web/src/notes/web/components/list.tsx', `export interface Props {\n  id: string;\n}\nexport type Lang = 'en' | 'ar';\nexport const size = (p: { id: string }) => p.id.length;`, []],
  ['types in the composition files', 'apps/web/src/i18n.ts', `export type Lang = 'en' | 'ar';\nexport interface Dictionary {\n  dir: string;\n}`, []],
];

describe('arch/no-page-types (rule 5 d)', () => {
  describe('fails', () => eachCase(invalid));
  describe('passes', () => eachCase(valid));

  it('names what is declared, and starts with the rule', async () => {
    expect(await messages(PAGE, `${LIST}\ninterface Note {\n  id: string;\n}\nexport const a = defineListPage({ id: 'a' } as { id: string } as never);`)).toEqual([
      'rule 5: interface Note is declared in a page or slot fill file; types of API data come from the generated client (through the page primitives and SlotProps).',
      'rule 5: an inline object type in a page or slot fill file; types of API data come from the generated client (through the page primitives and SlotProps).',
    ]);
  });
});
