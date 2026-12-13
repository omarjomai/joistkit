// Case h, correct.
import { shop } from './shared.ts';

export const configured = shop.configure({ currency: 'EUR', maxItems: 50 });
