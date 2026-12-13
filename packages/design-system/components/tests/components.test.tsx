import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Heading, LanguageSwitch, StatusBadge, Text } from '../src/index.ts';

afterEach(cleanup);

describe('Heading', () => {
  it('renders the requested level', () => {
    render(<Heading level={2}>Members</Heading>);
    expect(screen.getByRole('heading', { level: 2, name: 'Members' })).toBeTruthy();
  });
  it('defaults to level 1', () => {
    render(<Heading>Home</Heading>);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});

describe('Text', () => {
  it('renders muted text with the muted token', () => {
    render(<Text tone="muted">hint</Text>);
    expect(screen.getByText('hint').className).toContain('text-muted');
  });
});

describe('StatusBadge', () => {
  it.each([
    ['loading', 'text-muted'],
    ['ok', 'text-success'],
    ['error', 'text-danger'],
  ] as const)('%s state is announced politely and uses its token', (state, cls) => {
    render(<StatusBadge state={state} label={`label ${state}`} />);
    const badge = screen.getByRole('status');
    expect(badge.getAttribute('aria-live')).toBe('polite');
    expect(badge.getAttribute('data-state')).toBe(state);
    expect(badge.textContent).toBe(`label ${state}`);
    expect(badge.className).toContain(cls);
  });
  it('marks the loading state as busy', () => {
    render(<StatusBadge state="loading" label="Checking" />);
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
  });
});

describe('LanguageSwitch', () => {
  const options = [
    { value: 'en', label: 'English' },
    { value: 'ar', label: 'العربية' },
  ];
  it('shows the current choice as pressed and reports a new one', () => {
    const onChange = vi.fn();
    render(<LanguageSwitch label="Language" value="en" options={options} onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Language' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'العربية' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(onChange).toHaveBeenCalledWith('ar');
  });
  it('gives each option its own lang attribute', () => {
    render(<LanguageSwitch label="Language" value="en" options={options} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'العربية' }).getAttribute('lang')).toBe('ar');
  });
});
