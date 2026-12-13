// What the page implementations (list, form, detail) share: one internal entry point, plus the
// state panel helper of the two pages that load data.
import type { PageStateKind, PageStateProps } from '@joistkit/ds-patterns';
import { builtIn } from './i18n.js';
import { pick, type Language, type Text } from './text.js';

export { builtIn } from './i18n.js';
export { checkPageId, type NotApplicable, type PageDefinition, type PageId } from './page.js';
export { call, usePages } from './runtime.js';
export { slotPoints, useSlotArea, type SlotPoint } from './slot.js';
export { refusalText, shownValue, stateOf, type Refusals, type ValueTexts } from './states.js';
export { pick, type Text } from './text.js';

/** The state panel for a page that loads data: the message in the current language, and a retry on error. */
export function statePanel(state: PageStateKind | undefined, messages: Record<PageStateKind, Text>, language: Language, onRetry: () => void): PageStateProps | undefined {
  if (state === undefined) return undefined;
  return { state, message: pick(messages[state], language), retry: state === 'error' ? { label: pick(builtIn.retry, language), onRetry } : undefined };
}
