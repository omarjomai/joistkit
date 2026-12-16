// T005: the schema subset checker used by the contract tests (research R9).
import { describe, expect, it } from 'vitest';
import { type Schema, check } from './schema-check.ts';

const doc: Schema = {
  type: 'object',
  oneOf: [
    { type: 'object', required: ['ok', 'items'], additionalProperties: false, properties: { ok: { const: true }, items: { type: 'array', items: { type: 'string' } } } },
    { type: 'object', required: ['ok', 'error'], additionalProperties: false, properties: { ok: { const: false }, error: { type: 'object', required: ['code'], properties: { code: { enum: ['A', 'B'] } } } } },
  ],
};

describe('schema-check', () => {
  it('accepts values that fit exactly one option', () => {
    expect(check(doc, { ok: true, items: ['a'] })).toEqual([]);
    expect(check(doc, { ok: false, error: { code: 'B' } })).toEqual([]);
  });
  it('reports a missing field, an undeclared field, a wrong type and a value outside an enum', () => {
    expect(check(doc, { ok: true })).not.toEqual([]);
    expect(check(doc, { ok: true, items: [], extra: 1 })).not.toEqual([]);
    expect(check(doc, { ok: true, items: [1] })).not.toEqual([]);
    expect(check(doc, { ok: false, error: { code: 'C' } })).not.toEqual([]);
    expect(check({ type: 'integer' }, 1.5)).toEqual(['$: expected integer, got number']);
    expect(check({ type: ['string', 'null'] }, null)).toEqual([]);
  });
});
