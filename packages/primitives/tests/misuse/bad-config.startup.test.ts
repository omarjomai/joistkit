// Case h (start-up): a configuration value only known at run time (from the environment, say)
// that breaks the schema stops the app before it serves, naming the module and the field.
import { describe, expect, it } from 'vitest';
import { assemble, defineApp } from '../../src/app.js';
import { shop } from './shared.ts';

describe('misuse case h: module configuration that breaks its schema', () => {
  it('fails assembly with "module <id>: config.<field>: <message>"', () => {
    const fromEnv = JSON.parse('{"currency":"EUR","maxItems":"fifty"}') as { currency: string; maxItems: number };
    expect(() => assemble(defineApp({ name: 'h', modules: [shop.configure(fromEnv)] }))).toThrow('module shop: config.maxItems: Invalid input: expected number, received string');
  });
});
