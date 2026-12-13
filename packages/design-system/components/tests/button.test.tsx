import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../src/index.ts';

afterEach(cleanup);

describe('Button', () => {
  it.each(['primary', 'secondary', 'danger'] as const)('renders the %s tone with tokens only', (tone) => {
    render(<Button tone={tone}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.getAttribute('data-tone')).toBe(tone);
    expect(button.className).not.toMatch(/#|\[|ml-|mr-|pl-|pr-|left|right/);
  });

  it('defaults to a secondary, type="button" button', () => {
    render(<Button>Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    expect([button.getAttribute('type'), button.getAttribute('data-tone')]).toEqual(['button', 'secondary']);
  });

  it('calls onClick, and not when disabled', () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Go</Button>);
    fireEvent.click(screen.getByRole('button'));
    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });
});
