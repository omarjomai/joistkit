// Case h (type level): a literal configuration that breaks the module's config schema.
import { shop } from './shared.ts';

// expect-error TS2322: Type 'string' is not assignable to type 'number'
export const configured = shop.configure({ currency: 'EUR', maxItems: 'fifty' });
