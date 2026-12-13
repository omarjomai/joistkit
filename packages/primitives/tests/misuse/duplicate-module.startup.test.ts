// Case i (start-up): module ids the type checker cannot see (not literals) are still checked when
// the app is assembled.
import { describe, expect, it } from 'vitest';
import { assemble, defineApp } from '../../src/app.js';
import { defineModule } from '../../src/module.js';

describe('misuse case i: the same module listed twice', () => {
  it('fails assembly with "duplicate module <id>"', () => {
    const id: string = ['no', 'tes'].join('');
    const a = defineModule({ id });
    const b = defineModule({ id });
    expect(() => assemble(defineApp({ name: 'i', modules: [a, b] }))).toThrow('duplicate module notes: it is listed twice in app i');
  });
});
