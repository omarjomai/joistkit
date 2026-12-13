import { cleanup, fireEvent, render, screen } from '@testing-library/react';

// West of UTC, so a calendar date formatted in local time would show the previous day (each test
// file runs in its own process; Node applies a TZ change at once).
process.env.TZ = 'America/Los_Angeles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageState, formatValue } from '../src/index.ts';

afterEach(() => {
  cleanup();
  document.documentElement.dir = '';
});

describe('PageState', () => {
  it.each(['loading', 'empty', 'error', 'no-permission'] as const)('shows the %s state with its message', (state) => {
    render(<PageState state={state} message={`m-${state}`} />);
    const status = screen.getByRole('status');
    expect([status.getAttribute('data-state'), status.textContent]).toEqual([state, `m-${state}`]);
    expect(status.className).toContain('text-start');
  });

  it('offers a retry on error', () => {
    const onRetry = vi.fn();
    render(<PageState state="error" message="Failed" retry={{ label: 'Try again', onRetry }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders the same way right to left, with Arabic text', () => {
    document.documentElement.dir = 'rtl';
    render(<PageState state="no-permission" message="ليست لديك صلاحية" />);
    expect(screen.getByRole('status').textContent).toBe('ليست لديك صلاحية');
  });
});

describe('formatValue', () => {
  it('formats numbers and dates per language, and shows null as empty', () => {
    expect(formatValue(1234.5, 'en')).toBe(new Intl.NumberFormat('en').format(1234.5));
    expect(formatValue(1234.5, 'ar')).toBe(new Intl.NumberFormat('ar').format(1234.5));
    const iso = '2026-12-08T10:30:00Z';
    expect(formatValue(iso, 'en')).toBe(new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)));
    // A calendar date is the same day in every time zone (not the day before, west of UTC).
    expect(formatValue('2026-12-08', 'en')).toMatch(/Dec 8, 2026/);
    expect(formatValue('2026-12-08', 'ar')).toBe(new Intl.DateTimeFormat('ar', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 11, 8))));
    // Text that only looks like a date-time without a time zone stays as sent.
    expect(formatValue('2026-12-08T10:30', 'en')).toBe('2026-12-08T10:30');
    expect([formatValue(null, 'en'), formatValue(undefined, 'ar')]).toEqual(['', '']);
    expect([formatValue(true, 'en'), formatValue(false, 'ar')]).toEqual(['Yes', 'لا']);
    expect(formatValue('plain', 'en')).toBe('plain');
  });
});
