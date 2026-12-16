// T005: checks a value against the JSON Schema subset the server's schemas use (research R9):
// type, properties, required, items, enum, const, additionalProperties: false, oneOf. Returns the
// problems found; an empty list means the value fits. Used to check real CLI output against the
// output schemas, so a CLI contract change fails a test (SC-003).
export type Schema = {
  type?: string | string[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: unknown[];
  const?: unknown;
  additionalProperties?: boolean | Schema;
  oneOf?: Schema[];
  [key: string]: unknown;
};

const typeOf = (value: unknown): string => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
};

export function check(schema: Schema, value: unknown, at = '$'): string[] {
  const problems: string[] = [];
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual = typeOf(value);
    if (!types.includes(actual) && !(actual === 'integer' && types.includes('number'))) return [`${at}: expected ${types.join(' or ')}, got ${actual}`];
  }
  if (schema.const !== undefined && value !== schema.const) problems.push(`${at}: expected ${JSON.stringify(schema.const)}`);
  if (schema.enum !== undefined && !schema.enum.includes(value)) problems.push(`${at}: ${JSON.stringify(value)} is not one of ${JSON.stringify(schema.enum)}`);
  if (typeOf(value) === 'object') {
    const object = value as Record<string, unknown>;
    for (const key of schema.required ?? []) if (!(key in object)) problems.push(`${at}: missing ${key}`);
    for (const [key, item] of Object.entries(object)) {
      const sub = schema.properties?.[key];
      if (sub !== undefined) problems.push(...check(sub, item, `${at}.${key}`));
      else if (schema.additionalProperties === false) problems.push(`${at}: ${key} is not declared`);
      else if (typeof schema.additionalProperties === 'object') problems.push(...check(schema.additionalProperties, item, `${at}.${key}`));
    }
  }
  if (Array.isArray(value) && schema.items !== undefined) value.forEach((item, i) => problems.push(...check(schema.items as Schema, item, `${at}[${i}]`)));
  if (schema.oneOf !== undefined) {
    const fits = schema.oneOf.filter((option) => check(option, value, at).length === 0).length;
    if (fits !== 1) problems.push(`${at}: fits ${fits} of the oneOf options, not exactly 1`);
  }
  return problems;
}
