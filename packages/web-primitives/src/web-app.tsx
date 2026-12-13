// createWebApp (spec 004b FR-014, research R7; not a primitive, like 004's createServer): checks the
// web app's page list at start and returns its routes. Literal duplicate paths fail type-checking
// (misuse case j); fills for pages the list does not include fail at start (case i).
import type { RouteObject } from 'react-router';
import type { PageDefinition } from './page.js';
import { SlotFillsContext, type SlotFill, type SlotPoint } from './slot.js';

type PathOf<E> = E extends { readonly path: infer P extends string } ? P : never;
type FirstDuplicate<T extends readonly unknown[], Seen extends string = never> = T extends readonly [infer H, ...infer R]
  ? string extends PathOf<H>
    ? FirstDuplicate<R, Seen>
    : PathOf<H> extends Seen
      ? PathOf<H>
      : FirstDuplicate<R, Seen | PathOf<H>>
  : never;
/** Fails type-checking when two literal page paths are equal. */
export type UniquePagePaths<Pages extends readonly unknown[]> = [FirstDuplicate<Pages>] extends [never] ? unknown : { readonly 'duplicate page path': FirstDuplicate<Pages> };

export interface WebApp {
  /** One route per page, for React Router. */
  readonly routes: RouteObject[];
}

export function createWebApp<const Pages extends readonly PageDefinition[]>(options: { pages: Pages & UniquePagePaths<Pages>; slots?: readonly SlotFill[] }): WebApp {
  const pages: readonly PageDefinition[] = options.pages;
  const byPath = new Map<string, string>();
  for (const page of pages) {
    const other = byPath.get(page.path);
    if (other !== undefined) throw new Error(`duplicate page path ${page.path}: page ${other} and page ${page.id}`);
    byPath.set(page.path, page.id);
  }
  // Page ids name the extension points (`<page id>.<place>`), so two pages must not share one.
  const ids = new Set<string>();
  for (const page of pages) {
    if (ids.has(page.id)) throw new Error(`duplicate page id ${page.id}: two listed pages use it (paths ${pages.filter((p) => p.id === page.id).map((p) => p.path).join(' and ')})`);
    ids.add(page.id);
  }
  // A fill must name a point of a listed page object, not only a listed id: another page reusing
  // the id would hand the fill props of the wrong kind.
  const points = new Set(pages.flatMap((page) => Object.values((page as { slots?: Record<string, SlotPoint<unknown>> }).slots ?? {})));
  const fills = new Map<string, SlotFill[]>();
  for (const fill of options.slots ?? []) {
    if (!points.has(fill.point)) throw new Error(`slot ${fill.point.name}: page ${fill.point.pageId} is not listed in the web app`);
    fills.set(fill.point.name, [...(fills.get(fill.point.name) ?? []), fill]);
  }
  return {
    routes: pages.map((page) => ({
      path: page.path,
      element: (
        <SlotFillsContext.Provider value={fills}>
          <page.Component />
        </SlotFillsContext.Provider>
      ),
    })),
  };
}
