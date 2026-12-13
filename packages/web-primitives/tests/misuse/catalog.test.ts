// The page misuse catalog is complete (spec 004b FR-016, SC-001): every case a–j in
// contracts/page-misuse-catalog.md has its files here (004's suites, shared). Strict since T052: a
// case without its files fails.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeCompleteness } from '../../../primitives/tests/misuse/suites.ts';

const dir = path.dirname(fileURLToPath(import.meta.url));

describeCompleteness({
  dir,
  contract: path.resolve(dir, '../../../../specs/004b-web-primitives/contracts/page-misuse-catalog.md'),
  stems: {
    a: 'list-unknown-column',
    b: 'list-not-a-list',
    c: 'form-unknown-field',
    d: 'form-not-a-command',
    e: 'form-missing-required',
    f: 'detail-unknown-action',
    g: 'text-missing-arabic',
    h: 'slot-wrong-props',
    i: 'slot-page-not-listed',
    j: 'duplicate-path',
  },
});
