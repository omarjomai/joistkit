// The catalog is complete (FR-020, SC-001): every case a–l in contracts/misuse-catalog.md has its
// files here. Type-level cases need a .fail.ts and an .ok.ts (checked by harness.test.ts); start-up
// cases need a .startup.test.ts. Strict since T061: a case without its files fails.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeCompleteness } from './suites.ts';

const dir = path.dirname(fileURLToPath(import.meta.url));

describeCompleteness({
  dir,
  contract: path.resolve(dir, '../../../../specs/004-composition-primitives/contracts/misuse-catalog.md'),
  stems: {
    a: 'no-policy',
    b: 'wrong-output',
    c: 'undeclared-input',
    d: 'unlisted-policy',
    e: 'emit-wrong-payload',
    f: 'on-unknown-event',
    g: 'enqueue-wrong-payload',
    h: 'bad-config',
    i: 'duplicate-module',
    j: 'tenant-without-org',
    k: 'client-wrong-input',
    l: 'client-undeclared-field',
  },
});
