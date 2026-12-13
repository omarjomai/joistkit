// What every page definition shares (spec 004b data-model.md).
import type { ComponentType } from 'react';
import type { PageKind } from './states.js';

/** `<module>.<page>`. */
export type PageId = `${string}.${string}`;

/** A state that cannot occur on a page, with the reason (constitution Principle V, FR-008). */
export type NotApplicable = Partial<Record<'loading' | 'empty' | 'no-permission', string>>;

export interface PageDefinition {
  readonly type: 'page';
  readonly kind: PageKind;
  readonly id: string;
  readonly path: string;
  /** The operations the page calls, by path in the generated client. */
  readonly operations: readonly string[];
  readonly notApplicable: NotApplicable;
  readonly Component: ComponentType;
}

export const PAGE_ID = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/;

export function checkPageId(id: string): void {
  if (!PAGE_ID.test(id)) throw new Error(`page id "${id}" must be <module>.<page> in lower-case kebab-case`);
}
