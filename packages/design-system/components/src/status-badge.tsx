export type Status = 'loading' | 'ok' | 'error';

export interface StatusBadgeProps {
  state: Status;
  /** Visible text; the caller supplies it in the page language. */
  label: string;
}

const STYLE: Record<Status, string> = {
  loading: 'bg-surface-muted text-muted',
  ok: 'bg-success-surface text-success',
  error: 'bg-danger-surface text-danger',
};

export function StatusBadge({ state, label }: StatusBadgeProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      aria-busy={state === 'loading'}
      data-state={state}
      className={`inline-flex items-center gap-2 rounded-control px-3 py-1 text-sm font-medium ${STYLE[state]}`}
    >
      {label}
    </span>
  );
}
