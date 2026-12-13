// Display formatting shared by the page patterns (spec 004b, contracts/page-patterns.md): numbers
// and dates follow the current language's conventions; null and missing values show as empty.
export type PatternLanguage = 'en' | 'ar';

// A calendar date, or a date-time with its time zone (as the server's JSON sends timestamps).
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
const YES_NO: Record<PatternLanguage, [string, string]> = { en: ['Yes', 'No'], ar: ['نعم', 'لا'] };

export function formatValue(value: unknown, lang: PatternLanguage): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return new Intl.NumberFormat(lang).format(value);
  if (typeof value === 'boolean') return YES_NO[lang][value ? 0 : 1];
  if (typeof value === 'string' && (DATE_ONLY.test(value) || DATE_TIME.test(value))) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      // A calendar date has no time zone: show the same day everywhere (it parses as UTC midnight).
      return DATE_ONLY.test(value)
        ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
        : new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
    }
  }
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}
