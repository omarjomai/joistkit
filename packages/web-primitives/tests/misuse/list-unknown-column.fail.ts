// Case a: a list column names a field the rows do not have (`secret` is never in the output).
import { defineListPage } from '@joistkit/web-primitives';
import { label, listBase } from './shared.ts';

export const page = defineListPage({
  ...listBase,
  columns: [
    // expect-error TS2322: Type '"secret"' is not assignable to type
    { field: 'secret', label },
  ],
});
