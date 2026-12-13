// Harness self-check: a plain type error with no primitives involved.
// expect-error TS2322: Type 'string' is not assignable to type 'number'
export const count: number = 'three';
