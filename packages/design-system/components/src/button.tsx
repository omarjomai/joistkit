import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonTone = 'primary' | 'secondary' | 'danger';

export interface ButtonProps {
  tone?: ButtonTone;
  type?: ButtonHTMLAttributes<HTMLButtonElement>['type'];
  disabled?: boolean;
  onClick?: () => void;
  /** Accessible name when the visible text is not enough. */
  'aria-label'?: string;
  children: ReactNode;
}

const TONE: Record<ButtonTone, string> = {
  primary: 'bg-primary text-primary-contrast border border-primary',
  secondary: 'bg-surface text-text border border-border',
  danger: 'bg-danger-surface text-danger border border-danger',
};

/** The one base button of the starter set (spec 004b FR-010). Logical layout only. */
export function Button({ tone = 'secondary', type = 'button', disabled = false, onClick, children, ...aria }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={aria['aria-label']}
      data-tone={tone}
      className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium disabled:opacity-50 ${TONE[tone]}`}
    >
      {children}
    </button>
  );
}
