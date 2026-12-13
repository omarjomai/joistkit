// Small shared building blocks for forms and pages.
import type { ReactNode } from 'react';
import { useId } from 'react';
import type { z } from 'zod';
import { issueMessage } from '../i18n';
import { useLanguage, useT } from '../language';

/** Shown for pages that do not exist and for records of another agency. "Not found" stays in English. */
export function NotFound() {
  const t = useT();
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="mt-2 text-slate-600">{t('notFoundText')}</p>
    </div>
  );
}

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{children}</h1>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

/** A failed request. Server messages are in English, so Arabic screens show a general message. */
export function ErrorText({ error }: { error: unknown }) {
  const language = useLanguage();
  const t = useT();
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-red-700">
      {language === 'en' && error instanceof Error ? error.message : t('errorGeneric')}
    </p>
  );
}

export type FieldErrors = Record<string, string>;

/** First message per field from a failed Zod parse, in the screen's language. */
export function useFieldErrors(): (error: z.ZodError) => FieldErrors {
  const language = useLanguage();
  return (error) => {
    const out: FieldErrors = {};
    for (const issue of error.issues) {
      const key = String(issue.path[0] ?? '');
      out[key] ??= issueMessage(language, issue);
    }
    return out;
  };
}

interface ControlProps {
  id: string;
  /** Ids of the hint and error texts, for aria-describedby. */
  describedBy: string | undefined;
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (control: ControlProps) => ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children({ id, describedBy })}
      {hint && (
        <p id={hintId} className="text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  type?: 'text' | 'email' | 'password' | 'number' | 'search';
  autoComplete?: string;
}

export function TextField(props: TextFieldProps) {
  const numeric = props.type === 'number';
  return (
    <Field label={props.label} hint={props.hint} error={props.error}>
      {({ id, describedBy }) => (
        <input
          id={id}
          className="input"
          type={props.type ?? 'text'}
          inputMode={numeric ? 'numeric' : undefined}
          min={numeric ? 0 : undefined}
          step={numeric ? 1 : undefined}
          value={props.value}
          autoComplete={props.autoComplete}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

export function SelectField<T extends string>(props: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; error?: string }) {
  return (
    <Field label={props.label} error={props.error}>
      {({ id, describedBy }) => (
        <select id={id} className="input" value={props.value} aria-describedby={describedBy} onChange={(e) => props.onChange(e.target.value as T)}>
          {props.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Form({ onSubmit, children, className = 'max-w-lg space-y-4' }: { onSubmit: () => void; children: ReactNode; className?: string }) {
  return (
    <form
      className={className}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}
