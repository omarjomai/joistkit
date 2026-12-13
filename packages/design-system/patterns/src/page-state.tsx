import { Button } from '@joistkit/ds-components';

export type PageStateKind = 'loading' | 'empty' | 'error' | 'no-permission';

export interface PageStateProps {
  state: PageStateKind;
  /** Already in the page language. */
  message: string;
  /** Offered with the error state. */
  retry?: { label: string; onRetry: () => void };
}

const TONE: Record<PageStateKind, string> = {
  loading: 'bg-surface-muted text-muted',
  empty: 'bg-surface-muted text-text',
  error: 'bg-danger-surface text-danger',
  'no-permission': 'bg-surface-muted text-text',
};

/** One panel for the four screen states (constitution Principle V); never a blank page. */
export function PageState({ state, message, retry }: PageStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={state === 'loading'}
      data-state={state}
      className={`flex flex-col items-start gap-3 rounded-panel border border-border p-6 text-start ${TONE[state]}`}
    >
      <p className="text-base">{message}</p>
      {retry === undefined ? null : <Button onClick={retry.onRetry}>{retry.label}</Button>}
    </div>
  );
}
