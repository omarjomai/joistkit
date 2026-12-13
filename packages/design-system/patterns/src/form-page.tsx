import { Button } from '@joistkit/ds-components';
import type { ReactNode } from 'react';
import { PageState, type PageStateProps } from './page-state.js';
import { SimplePage } from './simple-page.js';

export type FormControl = 'text' | 'long-text' | 'number' | 'yes-no' | 'choice' | 'password';

export interface FormField {
  name: string;
  /** Already in the page language. */
  label: string;
  control: FormControl;
  value: string | boolean;
  required?: boolean;
  error?: string;
  /** For `choice`. */
  options?: readonly { value: string; label: string }[];
  /** For `password`: a new password (the browser may suggest one) rather than the current one. */
  newPassword?: boolean;
}

export interface FormPageProps {
  title: string;
  actions?: ReactNode;
  fields: readonly FormField[];
  /** Errors that belong to no shown field. */
  formError?: string;
  submitLabel: string;
  /** While true, the submit button is disabled. */
  pending: boolean;
  onChange: (name: string, value: string | boolean) => void;
  onSubmit: () => void;
  /** Shown above the form; the form and its values stay. */
  state?: PageStateProps;
}

const INPUT = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-base text-text';

function Control({ field }: { field: FormField & { onChange: FormPageProps['onChange'] } }) {
  const id = `field-${field.name}`;
  const describedBy = field.error === undefined ? undefined : `${id}-error`;
  const common = { id, name: field.name, required: field.required, 'aria-invalid': field.error !== undefined, 'aria-describedby': describedBy };
  switch (field.control) {
    case 'long-text':
      return <textarea {...common} rows={5} className={INPUT} value={String(field.value)} onChange={(e) => field.onChange(field.name, e.target.value)} />;
    case 'number':
      return <input {...common} type="number" inputMode="decimal" className={INPUT} value={String(field.value)} onChange={(e) => field.onChange(field.name, e.target.value)} />;
    case 'password':
      return (
        <input
          {...common}
          type="password"
          autoComplete={field.newPassword === true ? 'new-password' : 'current-password'}
          className={INPUT}
          value={String(field.value)}
          onChange={(e) => field.onChange(field.name, e.target.value)}
        />
      );
    case 'yes-no':
      return <input {...common} type="checkbox" className="size-5 rounded-control border border-border" checked={field.value === true} onChange={(e) => field.onChange(field.name, e.target.checked)} />;
    case 'choice':
      return (
        <select {...common} className={INPUT} value={String(field.value)} onChange={(e) => field.onChange(field.name, e.target.value)}>
          <option value="" />
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    default:
      return <input {...common} type="text" className={INPUT} value={String(field.value)} onChange={(e) => field.onChange(field.name, e.target.value)} />;
  }
}

/** A form for one command, with field errors under their controls (spec 004b, contracts/page-patterns.md). */
export function FormPage({ title, actions, fields, formError, submitLabel, pending, onChange, onSubmit, state }: FormPageProps) {
  return (
    <SimplePage title={title} actions={actions}>
      {state === undefined ? null : <PageState {...state} />}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) onSubmit();
        }}
      >
        {fields.map((field) => (
          <div key={field.name} className={field.control === 'yes-no' ? 'flex items-center gap-3' : 'flex flex-col gap-1'}>
            <label htmlFor={`field-${field.name}`} className="text-sm font-medium text-text">
              {field.label}
            </label>
            <Control field={{ ...field, onChange }} />
            {field.error === undefined ? null : (
              <p id={`field-${field.name}-error`} className="text-sm text-danger">
                {field.error}
              </p>
            )}
          </div>
        ))}
        {formError === undefined ? null : (
          <p role="alert" className="rounded-control bg-danger-surface px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <div>
          <Button type="submit" tone="primary" disabled={pending}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </SimplePage>
  );
}
