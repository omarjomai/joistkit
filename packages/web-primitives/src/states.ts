// From 004's operation outcomes to the four screen states (spec 004b FR-008, research R5).
import type { PageStateKind } from '@joistkit/ds-patterns';
import { pick, type Language, type Text } from './text.js';

export type PageKind = 'list' | 'form' | 'detail';

/** The standard error body of 004 (data-model.md "Error outcome"). */
export interface ErrorBody {
  error: { code: string; message: string; issues?: { path: string; message: string }[]; retryable?: boolean };
}

/**
 * A page's own texts for refusals (spec 006), shown instead of the server's message for that
 * error code, so a refusal reads in the page's language.
 */
export interface Refusals {
  readonly unauthenticated?: Text;
  readonly not_found?: Text;
  readonly conflict?: Text;
}

/** A page's own texts for fixed values of a field (spec 006): a role, a state. */
export type ValueTexts = Readonly<Record<string, Text>>;

/** The page's text for a refusal, or undefined when it has none for that code. */
export function refusalText(refusals: Refusals | undefined, outcome: Outcome<unknown>, language: Language): string | undefined {
  if (outcome.ok || refusals === undefined) return undefined;
  const code = outcome.error?.error.code;
  const text = code === 'unauthenticated' || code === 'not_found' || code === 'conflict' ? refusals[code] : undefined;
  return text === undefined ? undefined : pick(text, language);
}

/** A field value as shown: the page's text for a known fixed value, else the value itself. */
export function shownValue(value: unknown, values: ValueTexts | undefined, language: Language): unknown {
  if (values === undefined || (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')) return value;
  const text = values[String(value)];
  return text === undefined ? value : pick(text, language);
}

/** One call's result: the data, or the HTTP status (null when there was no answer) and error body. */
export type Outcome<T> = { ok: true; status: number; data: T } | { ok: false; status: number | null; error: ErrorBody | null };

/**
 * The screen state for an outcome, or undefined when the page shows its content. `undefined`
 * outcome means the request is pending.
 */
export function stateOf<T>(outcome: Outcome<T> | undefined, kind: PageKind, isEmpty?: (data: T) => boolean): PageStateKind | undefined {
  if (outcome === undefined) return 'loading';
  if (outcome.ok) return isEmpty?.(outcome.data) ? 'empty' : undefined;
  if (outcome.status === 403) return 'no-permission';
  if (outcome.status === 404 && kind === 'detail') return 'empty';
  return 'error';
}
