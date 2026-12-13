// Tokens and API-equivalent spend (research R11).
import type { Prices, Usage } from '../schemas.ts';
import { round } from './quality.ts';

export interface Cost {
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number };
  usd: number;
}

export function cost(usage: readonly Usage[], prices: Prices): Cost {
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  let usd = 0;
  for (const u of usage) {
    const p = prices.models[u.model];
    if (!p) throw new Error(`No price for model "${u.model}" in prices.json`);
    tokens.input += u.input;
    tokens.output += u.output;
    tokens.cacheRead += u.cacheRead;
    tokens.cacheWrite += u.cacheWrite;
    usd += (u.input * p.inputPerMTok + u.output * p.outputPerMTok + u.cacheRead * p.cacheReadPerMTok + u.cacheWrite * p.cacheWritePerMTok) / 1e6;
  }
  return { tokens, usd: round(usd, 4) };
}
