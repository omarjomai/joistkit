// defineDetailPage (spec 004b US4, FR-006): one record from a record query, with actions that run
// commands and reload it, extension points beside it, and the four screen states (404 is empty).
import type { ButtonTone } from '@joistkit/ds-components';
import { DetailPage, type DetailConfirmation } from '@joistkit/ds-patterns';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { CommandInput, CommandOutput, CommandPath, RecordOf, RecordPath } from './operations.js';
import {
  builtIn,
  call,
  checkPageId,
  pick,
  refusalText,
  shownValue,
  slotPoints,
  stateOf,
  statePanel,
  usePages,
  useSlotArea,
  type NotApplicable,
  type PageDefinition,
  type PageId,
  type Refusals,
  type SlotPoint,
  type Text,
  type ValueTexts,
} from './view.js';

/** An action runs one command with input built from the record (misuse case f: unknown commands fail). */
export type DetailAction<Rec> = {
  [C in CommandPath]: {
    readonly label: Text;
    readonly operation: C;
    readonly input: (record: Rec) => CommandInput<C>;
    /** Asked before the command runs. */
    readonly confirm?: Text;
    readonly tone?: ButtonTone;
    /** Spec 006: after success, go to this path (made from the command's output) instead of reloading. */
    readonly then?: (output: CommandOutput<C>) => string;
    /** Spec 006: the page's own texts for refusals of this command. */
    readonly refusals?: Refusals;
  };
}[CommandPath];

export interface DetailPageOptions<Id extends PageId, Path extends `${string}:id${string}`, P extends RecordPath, S extends string> {
  id: Id;
  path: Path;
  title: Text;
  /** A record query of the generated client (its input has `id`). */
  operation: P;
  /** `values`: the page's texts for fixed values of the field (spec 006), shown instead of the raw value. */
  fields: NoInfer<readonly { field: keyof RecordOf<P> & string; label: Text; values?: ValueTexts }[]>;
  /** Shown when the record does not exist (404). */
  notFound: Text;
  actions?: NoInfer<readonly DetailAction<RecordOf<P>>[]>;
  /** Extension points; a fill receives `{ record }`. */
  slots?: readonly S[];
  notApplicable?: NotApplicable;
}

export interface DetailPageDefinition<Id extends string, Path extends string, Rec, S extends string> extends PageDefinition {
  readonly kind: 'detail';
  readonly id: Id;
  readonly path: Path;
  readonly slots: { readonly [K in S]: SlotPoint<{ record: Rec }> };
}

export function defineDetailPage<const Id extends PageId, const Path extends `${string}:id${string}`, P extends RecordPath, const S extends string = never>(
  options: DetailPageOptions<Id, Path, P, S>,
): DetailPageDefinition<Id, Path, RecordOf<P>, S> {
  checkPageId(options.id);
  const slots = slotPoints<S, { record: RecordOf<P> }>(options.id, options.slots ?? []);
  const actions = (options.actions ?? []) as readonly {
    label: Text;
    operation: string;
    input: (record: unknown) => unknown;
    confirm?: Text;
    tone?: ButtonTone;
    then?: (output: unknown) => string;
    refusals?: Refusals;
  }[];

  /** A refused action: the server's message, or one of the built-in texts (picked at render). */
  type ActionError = { text: string } | { builtIn: 'actionForbidden' | 'error' };

  // One component per record: moving to another record (same route, new :id) starts fresh, with no
  // open confirmation or old error carried over.
  function DetailPageView() {
    const { id = '' } = useParams();
    return <RecordView key={id} id={id} />;
  }

  function RecordView({ id }: { id: string }) {
    const { client, language, onUnauthenticated } = usePages();
    const navigate = useNavigate();
    const location = useLocation();
    const here = location.pathname + location.search;
    const [confirming, setConfirming] = useState<number | undefined>(undefined);
    const [running, setRunning] = useState(false);
    const [actionError, setActionError] = useState<ActionError | undefined>(undefined);
    const query = useQuery({
      queryKey: [options.operation, { id }],
      queryFn: () => call(client, 'GET', options.operation, { params: { query: { id } } }),
      retry: false,
      networkMode: 'always',
    });
    const outcome = query.isPending ? undefined : query.data;
    const record = outcome?.ok ? (outcome.data as Record<string, unknown>) : undefined;
    const state = stateOf(outcome, 'detail');
    // Spec 006: a signed-out load goes to the app's sign-in, which returns here; nothing shows meanwhile.
    const signedOut = outcome?.ok === false && outcome.status === 401 && onUnauthenticated !== undefined;
    useEffect(() => {
      if (signedOut) onUnauthenticated?.(here);
    }, [signedOut, onUnauthenticated, here]);
    const slotProps = useMemo(() => ({ record }), [record]);
    const aside = useSlotArea(slots as Record<string, SlotPoint<unknown>>, slotProps);

    const run = async (index: number) => {
      const action = actions[index];
      if (action === undefined || record === undefined || running) return;
      setConfirming(undefined);
      setRunning(true);
      const result = await call(client, 'POST', action.operation, { body: action.input(record) });
      setRunning(false);
      if (result.ok) {
        setActionError(undefined);
        if (action.then !== undefined) void navigate(action.then(result.data));
        else await query.refetch();
      } else if (result.status === 401 && onUnauthenticated !== undefined) onUnauthenticated(here);
      else if (result.status === 403) setActionError({ builtIn: 'actionForbidden' });
      else {
        const own = refusalText(action.refusals, result, language);
        setActionError(own !== undefined ? { text: own } : result.error ? { text: result.error.error.message } : { builtIn: 'error' });
      }
    };

    const pending = confirming === undefined ? undefined : actions[confirming];
    const confirmation: DetailConfirmation | undefined =
      pending?.confirm === undefined || confirming === undefined
        ? undefined
        : {
            message: pick(pending.confirm, language),
            confirmLabel: pick(builtIn.confirm, language),
            cancelLabel: pick(builtIn.cancel, language),
            onConfirm: () => void run(confirming),
            onCancel: () => setConfirming(undefined),
            actionKey: `${pending.operation}-${confirming}`,
          };
    const message = { loading: builtIn.loading, empty: options.notFound, error: builtIn.error, 'no-permission': builtIn.noPermission };
    if (signedOut) return null;
    return (
      <DetailPage
        title={pick(options.title, language)}
        lang={language}
        fields={options.fields.map((f) => ({ label: pick(f.label, language), value: shownValue(record?.[f.field], f.values, language) }))}
        actions={actions.map((a, i) => ({
          key: `${a.operation}-${i}`,
          label: pick(a.label, language),
          tone: a.tone,
          disabled: running,
          onSelect: () => (a.confirm === undefined ? void run(i) : setConfirming(i)),
        }))}
        confirmation={confirmation}
        actionError={actionError === undefined ? undefined : 'text' in actionError ? actionError.text : pick(builtIn[actionError.builtIn], language)}
        state={statePanel(state, message, language, () => void query.refetch())}
        aside={aside}
      />
    );
  }

  return Object.freeze({
    type: 'page',
    kind: 'detail',
    id: options.id,
    path: options.path,
    operations: [options.operation, ...actions.map((a) => a.operation)],
    notApplicable: options.notApplicable ?? {},
    slots,
    Component: DetailPageView,
  });
}
