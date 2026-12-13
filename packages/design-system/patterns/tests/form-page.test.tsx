import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormPage, type FormField } from '../src/index.ts';

afterEach(cleanup);

const fields: FormField[] = [
  { name: 'title', label: 'Title', control: 'text', value: 'Hi', required: true, error: 'Too short' },
  { name: 'body', label: 'Body', control: 'long-text', value: '' },
  { name: 'count', label: 'Count', control: 'number', value: '3' },
  { name: 'pinned', label: 'Pinned', control: 'yes-no', value: true },
  { name: 'kind', label: 'Kind', control: 'choice', value: 'b', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
];

const renderForm = (props: Partial<Parameters<typeof FormPage>[0]> = {}) => {
  const onChange = vi.fn();
  const onSubmit = vi.fn();
  render(<FormPage title="New" fields={fields} submitLabel="Save" pending={false} onChange={onChange} onSubmit={onSubmit} {...props} />);
  return { onChange, onSubmit };
};

describe('FormPage', () => {
  it('renders one labelled control per field, fitting its control kind', () => {
    renderForm();
    expect((screen.getByLabelText('Title') as HTMLInputElement).type).toBe('text');
    expect(screen.getByLabelText('Body').tagName).toBe('TEXTAREA');
    expect((screen.getByLabelText('Count') as HTMLInputElement).type).toBe('number');
    expect((screen.getByLabelText('Pinned') as HTMLInputElement).checked).toBe(true);
    const kind = screen.getByLabelText('Kind') as HTMLSelectElement;
    expect([kind.tagName, kind.value, [...kind.options].map((o) => o.textContent)]).toEqual(['SELECT', 'b', ['', 'A', 'B']]);
  });

  it('shows a field error under its control and links it', () => {
    renderForm();
    const title = screen.getByLabelText('Title');
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(title.getAttribute('aria-describedby') as string)?.textContent).toBe('Too short');
  });

  it('reports changes with the field name and typed value', () => {
    const { onChange } = renderForm();
    fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'text' } });
    fireEvent.click(screen.getByLabelText('Pinned'));
    expect(onChange.mock.calls).toEqual([
      ['body', 'text'],
      ['pinned', false],
    ]);
  });

  it('submits once, and not while pending', () => {
    const { onSubmit } = renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledOnce();
    cleanup();
    const pending = renderForm({ pending: true });
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(screen.getByRole('button', { name: 'Save' }).closest('form') as HTMLFormElement);
    expect(pending.onSubmit).not.toHaveBeenCalled();
  });

  it('shows a form-level error and a state above the kept form', () => {
    renderForm({ formError: 'Body: too long', state: { state: 'no-permission', message: 'No permission' } });
    expect(screen.getByRole('alert').textContent).toBe('Body: too long');
    expect(screen.getByRole('status').textContent).toBe('No permission');
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Hi');
  });
});

// Spec 006 T018 (contracts/package-changes.md item 7): a masked password control.
describe('FormPage password control', () => {
  it('renders type="password" with the browser hint for a current or a new password', () => {
    renderForm({
      fields: [
        { name: 'password', label: 'Password', control: 'password', value: 'x' },
        { name: 'fresh', label: 'New password', control: 'password', value: '', newPassword: true },
      ],
    });
    const current = screen.getByLabelText('Password') as HTMLInputElement;
    const fresh = screen.getByLabelText('New password') as HTMLInputElement;
    expect([current.type, current.getAttribute('autocomplete'), current.value]).toEqual(['password', 'current-password', 'x']);
    expect([fresh.type, fresh.getAttribute('autocomplete')]).toEqual(['password', 'new-password']);
  });

  it('reports a change like a text field', () => {
    const { onChange } = renderForm({ fields: [{ name: 'password', label: 'Password', control: 'password', value: '' }] });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    expect(onChange).toHaveBeenCalledWith('password', 'secret');
  });
});
