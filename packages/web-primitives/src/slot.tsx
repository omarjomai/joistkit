// Extension points and `slot` (spec 004b FR-012, FR-013, research R6). A page declares its points
// by name; each point's props are fixed by the page kind (a list page passes its rows, a detail
// page its record). `slot(page.slots.<name>, Component)` fills a point; the component's props must
// match. Fills render in the order of the app's slot list, each inside its own error boundary.
import { Component, createContext, useContext, type ComponentType, type ReactNode } from 'react';

export interface SlotPoint<Props> {
  readonly type: 'slot-point';
  /** `<page id>.<place>`, for example `notes.detail.sidebar`. */
  readonly name: string;
  readonly pageId: string;
  /** Type only: the props a fill receives. */
  readonly props?: Props;
}

/** The props a fill of `point` receives. */
export type SlotProps<P> = P extends SlotPoint<infer Props> ? Props : never;

export interface SlotFill {
  readonly type: 'slot-fill';
  readonly point: SlotPoint<unknown>;
  readonly Component: ComponentType<never>;
}

export function slot<Props>(point: SlotPoint<Props>, component: ComponentType<NoInfer<Props>>): SlotFill {
  if (point?.type !== 'slot-point') throw new Error('slot(): the first argument must be an extension point of a page (page.slots.<name>)');
  return Object.freeze({ type: 'slot-fill', point: point as SlotPoint<unknown>, Component: component as ComponentType<never> });
}

export function slotPoints<const S extends string, Props>(pageId: string, names: readonly S[]): { readonly [K in S]: SlotPoint<Props> } {
  return Object.freeze(Object.fromEntries(names.map((n) => [n, Object.freeze({ type: 'slot-point', name: `${pageId}.${n}`, pageId })]))) as { readonly [K in S]: SlotPoint<Props> };
}

/** Fills by point name, provided by createWebApp. */
export const SlotFillsContext = createContext<ReadonlyMap<string, readonly SlotFill[]>>(new Map());

class FillBoundary extends Component<{ name: string; props: object; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  /** New props (new rows, another record) give a failed fill another try. */
  override componentDidUpdate(previous: { props: object }): void {
    if (this.state.failed && previous.props !== this.props.props) this.setState({ failed: false });
  }
  override componentDidCatch(error: unknown): void {
    console.error(`slot ${this.props.name}: a fill failed to render`, error);
  }
  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/** Renders every fill of the page's points, in point order then list order; undefined when none. */
export function useSlotArea(points: Record<string, SlotPoint<unknown>>, props: object): ReactNode | undefined {
  const fills = useContext(SlotFillsContext);
  const nodes = Object.values(points).flatMap((point) =>
    (fills.get(point.name) ?? []).map((fill, i) => {
      const Fill = fill.Component as ComponentType<object>;
      return (
        <div key={`${point.name}-${i}`} data-slot={point.name}>
          <FillBoundary name={point.name} props={props}>
            <Fill {...props} />
          </FillBoundary>
        </div>
      );
    }),
  );
  return nodes.length === 0 ? undefined : nodes;
}
