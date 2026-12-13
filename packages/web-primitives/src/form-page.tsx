// defineFormPage (spec 004b US3, FR-005, FR-009; Q2 = A): a command's input as a form whose fields
// are listed explicitly and checked against the input. Server validation errors appear under their
// fields; a pending submit cannot be sent twice. Forms load no data, so loading and empty are
// always recorded as not applicable (FR-008).
import { FormPage, type FormControl, type FormField } from '@joistkit/ds-patterns';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { CommandInput, CommandOutput, CommandPath, RequiredKeys } from './operations.js';
import type { Outcome } from './states.js';
import { builtIn, call, checkPageId, pick, refusalText, usePages, type PageDefinition, type PageId, type Refusals, type Text } from './view.js';

type ChoiceOption<V> = { readonly value: V; readonly label: Text };
/**
 * How a field is shown, fixed by its input type: a number field uses `number`, a boolean field
 * `yes-no`, a field whose input is a fixed list of values `choice` with its options, and a free
 * string field `text` (the default), `long-text` or `choice`. Arrays and objects cannot be shown
 * (`never`): give them in `values`.
 */
export type FieldSpec<V> = { readonly label: Text } & ([NonNullable<V>] extends [boolean]
  ? { readonly control: 'yes-no' }
  : [NonNullable<V>] extends [number]
    ? { readonly control: 'number' }
    : [NonNullable<V>] extends [string]
      ? string extends NonNullable<V>
        ?
            | { readonly control?: 'text' | 'long-text' }
            | { readonly control: 'choice'; readonly options: readonly ChoiceOption<string>[] }
            // Spec 006: masked; `newPassword` lets the browser suggest a new one.
            | { readonly control: 'password'; readonly newPassword?: boolean }
        : { readonly control: 'choice'; readonly options: readonly ChoiceOption<NonNullable<V>>[] }
      : never);

/** Keys `values` really supplies: named (not an index signature), required, and never undefined. */
type Supplied<V> = { [K in keyof V]-?: string extends K ? never : undefined extends V[K] ? never : K }[keyof V];
type MustShow<B, V> = Exclude<RequiredKeys<B>, Supplied<V>>;
/** Every required input field must be listed unless `values` supplies it (misuse case e). */
export type FormFields<B, V> = [B] extends [never]
  ? Readonly<Record<string, { readonly label: Text }>> // the operation is wrong: its own error is enough
  : { readonly [K in MustShow<B, V>]: FieldSpec<B[K]> } & { readonly [K in Exclude<keyof B, MustShow<B, V>>]?: FieldSpec<B[K]> };
/**
 * Keys of T that B does not have must be absent (misuse case c), even for a declared constant. When
 * the operation is wrong (B is never, or the union of every command), the operation's own error is
 * enough.
 */
type AllKeys<B> = B extends unknown ? keyof B : never;
/** Each field spec holds only label, control and options (a misspelled `control` is an error). */
type ExactSpecs<F> = { readonly [K in keyof F]: { readonly [X in Exclude<keyof F[K], 'label' | 'control' | 'options' | 'newPassword'>]: never } };
type NoExtraKeys<T, B> = [B] extends [never] ? unknown : { readonly [K in Exclude<keyof T, AllKeys<B>>]: never };

/** Forms load no data before submit: loading and empty cannot occur. */
export interface FormNotApplicable {
  readonly loading: string;
  readonly empty: string;
  readonly 'no-permission'?: string;
}

export interface FormPageOptions<Id extends PageId, Path extends string, P extends CommandPath, V, F> {
  id: Id;
  path: Path;
  title: Text;
  /** A command of the generated client. */
  operation: P;
  fields: F & NoExtraKeys<F, CommandInput<P>> & ExactSpecs<F>;
  /** Fixed input values, not shown. */
  values?: V & NoExtraKeys<V, CommandInput<P>>;
  submit: Text;
  /** Where to go after success. */
  then: string | ((output: CommandOutput<P>) => string);
  /** Spec 006: the page's own texts for refusals, shown instead of the server's message. */
  refusals?: Refusals;
  notApplicable: FormNotApplicable;
}

export interface FormPageDefinition<Id extends string, Path extends string> extends PageDefinition {
  readonly kind: 'form';
  readonly id: Id;
  readonly path: Path;
  readonly notApplicable: FormNotApplicable;
}

type Value = string | boolean;

/**
 * The input sent for one field. A blank field is left out (an optional field stays absent; a
 * required one gets the server's "required" message under it); yes/no is always sent.
 */
export function toInput(control: FormControl, value: Value): unknown {
  if (control === 'yes-no') return value === true;
  if (value === '') return undefined;
  return control === 'number' ? Number(value) : value;
}

export function defineFormPage<
  const Id extends PageId,
  const Path extends string,
  P extends CommandPath,
  V extends Partial<CommandInput<P>> = Record<never, never>,
  F extends FormFields<CommandInput<P>, V> = FormFields<CommandInput<P>, V>,
>(options: FormPageOptions<Id, Path, P, V, F>): FormPageDefinition<Id, Path> {
  checkPageId(options.id);
  const specs = Object.entries(options.fields as Record<string, { label: Text; control?: FormControl; options?: readonly ChoiceOption<string>[]; newPassword?: boolean }>).map(([name, spec]) => ({
    name,
    label: spec.label,
    control: spec.control ?? 'text',
    options: spec.options,
    newPassword: spec.newPassword,
  }));

  function FormPageView() {
    const { client, language } = usePages();
    const navigate = useNavigate();
    const [values, setValues] = useState<Record<string, Value>>(() => Object.fromEntries(specs.map((s) => [s.name, s.control === 'yes-no' ? false : ''])));
    const [pending, setPending] = useState(false);
    const [failure, setFailure] = useState<Outcome<unknown> | undefined>(undefined);
    const sending = useRef(false);
    const mounted = useRef(true);
    useEffect(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
      };
    }, []);

    const submit = async () => {
      if (sending.current) return;
      sending.current = true;
      setPending(true);
      const body: Record<string, unknown> = { ...(options.values as object | undefined) };
      for (const s of specs) {
        const input = toInput(s.control, values[s.name] ?? '');
        if (input !== undefined) body[s.name] = input;
      }
      const outcome = await call(client, 'POST', options.operation, { body });
      sending.current = false;
      // The user may have left the form while it was sending: do not pull them back.
      if (!mounted.current) return;
      setPending(false);
      // Spec 006: a password is never kept after it was sent.
      if (specs.some((s) => s.control === 'password')) setValues((v) => ({ ...v, ...Object.fromEntries(specs.filter((s) => s.control === 'password').map((s) => [s.name, ''])) }));
      if (outcome.ok) {
        setFailure(undefined);
        const then = options.then;
        void navigate(typeof then === 'function' ? then(outcome.data as CommandOutput<P>) : then);
      } else setFailure(outcome);
    };

    // How a failed submit is shown (004's outcomes):
    // - 400 validation: every issue under the field named by its first path segment, the rest at
    //   form level;
    // - 403: the no-permission state, with the "not allowed to do this" text;
    // - other 4xx (not found, conflict): the server's message at form level, since retrying the
    //   same input would fail the same way;
    // - 5xx or no answer: the error state, whose retry sends the kept values again.
    const fieldErrors = new Map<string, string[]>();
    const formErrors: string[] = [];
    let state: 'no-permission' | 'error' | undefined;
    if (failure !== undefined && !failure.ok) {
      const { status, error } = failure;
      if (status === 400) {
        const issues = error?.error.issues ?? [];
        for (const issue of issues) {
          const name = issue.path.split('.')[0] ?? '';
          if (specs.some((s) => s.name === name)) fieldErrors.set(name, [...(fieldErrors.get(name) ?? []), issue.message]);
          else formErrors.push(issue.path ? `${issue.path}: ${issue.message}` : issue.message);
        }
        if (issues.length === 0) formErrors.push(error?.error.message ?? pick(builtIn.error, language));
      } else if (status === 403) {
        state = 'no-permission';
      } else if (status !== null && status < 500) {
        formErrors.push(refusalText(options.refusals, failure, language) ?? error?.error.message ?? pick(builtIn.error, language));
      } else {
        state = 'error';
      }
    }

    const fields: FormField[] = specs.map((s) => ({
      name: s.name,
      label: pick(s.label, language),
      control: s.control,
      value: values[s.name] ?? '',
      error: fieldErrors.get(s.name)?.join(' '),
      options: s.options?.map((o) => ({ value: String(o.value), label: pick(o.label, language) })),
      newPassword: s.newPassword,
    }));
    return (
      <FormPage
        title={pick(options.title, language)}
        fields={fields}
        formError={formErrors.length > 0 ? formErrors.join(' · ') : undefined}
        submitLabel={pick(options.submit, language)}
        pending={pending}
        onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))}
        onSubmit={() => void submit()}
        state={
          state === undefined
            ? undefined
            : state === 'no-permission'
              ? { state, message: pick(builtIn.actionForbidden, language) }
              : { state: 'error', message: pick(builtIn.error, language), retry: { label: pick(builtIn.retry, language), onRetry: () => void submit() } }
        }
      />
    );
  }

  return Object.freeze({
    type: 'page',
    kind: 'form',
    id: options.id,
    path: options.path,
    operations: [options.operation],
    notApplicable: options.notApplicable,
    Component: FormPageView,
  });
}
