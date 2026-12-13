import { Button, type ButtonTone } from '@joistkit/ds-components';
import { useEffect, useRef, type ReactNode } from 'react';
import { formatValue, type PatternLanguage } from './format.js';
import { PageState, type PageStateProps } from './page-state.js';
import { SimplePage } from './simple-page.js';

export interface DetailAction {
  key: string;
  /** Already in the page language. */
  label: string;
  tone?: ButtonTone;
  disabled?: boolean;
  onSelect: () => void;
}

export interface DetailConfirmation {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** The action that asked; focus returns to its button when the question closes. */
  actionKey: string;
}

export interface DetailPageProps {
  title: string;
  lang: PatternLanguage;
  fields: readonly { label: string; value: unknown }[];
  actions?: readonly DetailAction[];
  /** Shown in place of the action row while an action waits for confirmation. */
  confirmation?: DetailConfirmation;
  actionError?: string;
  /** When set, the state panel replaces the record. */
  state?: PageStateProps;
  /** Extension-point fills, beside the record. */
  aside?: ReactNode;
}

/** One record, its actions and its four screen states (spec 004b, contracts/page-patterns.md). */
export function DetailPage({ title, lang, fields, actions = [], confirmation, actionError, state, aside }: DetailPageProps) {
  // Focus: into the question when it opens (on Cancel, the safe choice); back to the action's button
  // once the question has closed and that button can take focus again (it is disabled while the
  // action runs). Keyed on the action, so re-rendering an open question does not move focus.
  const cancelRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const openKey = confirmation?.actionKey;
  const returnTo = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (openKey === undefined) return;
    returnTo.current = openKey;
    cancelRef.current?.querySelector<HTMLButtonElement>('[data-cancel] button')?.focus();
  }, [openKey]);
  useEffect(() => {
    if (openKey !== undefined || returnTo.current === undefined) return;
    const button = actionsRef.current?.querySelector<HTMLButtonElement>(`[data-action="${returnTo.current}"] button`);
    if (button && !button.disabled) {
      button.focus();
      returnTo.current = undefined;
    }
  });
  if (state !== undefined) {
    return (
      <SimplePage title={title}>
        <PageState {...state} />
      </SimplePage>
    );
  }
  return (
    <SimplePage title={title}>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-panel border border-border p-4 text-start sm:grid-cols-3">
        {fields.map((f) => (
          <div key={f.label} className="contents">
            <dt className="text-sm font-medium text-muted">{f.label}</dt>
            <dd className="text-base text-text sm:col-span-2">
              <bdi>{formatValue(f.value, lang)}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {confirmation !== undefined ? (
        <div
          ref={cancelRef}
          role="alertdialog"
          aria-label={confirmation.message}
          onKeyDown={(e) => {
            if (e.key === 'Escape') confirmation.onCancel();
          }}
          className="flex flex-col gap-3 rounded-panel border border-border bg-surface-muted p-4"
        >
          <p className="text-base text-text">{confirmation.message}</p>
          <div className="flex gap-2">
            <Button tone="primary" onClick={confirmation.onConfirm}>
              {confirmation.confirmLabel}
            </Button>
            <span data-cancel>
              <Button onClick={confirmation.onCancel}>{confirmation.cancelLabel}</Button>
            </span>
          </div>
        </div>
      ) : actions.length > 0 ? (
        <div ref={actionsRef} className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <span key={a.key} data-action={a.key}>
              <Button tone={a.tone ?? 'secondary'} disabled={a.disabled} onClick={a.onSelect}>
                {a.label}
              </Button>
            </span>
          ))}
        </div>
      ) : null}
      {actionError === undefined ? null : (
        <p role="alert" className="rounded-control bg-danger-surface px-3 py-2 text-sm text-danger">
          {actionError}
        </p>
      )}
      {aside === undefined ? null : <aside className="flex flex-col gap-4">{aside}</aside>}
    </SimplePage>
  );
}
