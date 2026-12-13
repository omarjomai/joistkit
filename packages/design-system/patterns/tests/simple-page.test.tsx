import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SimplePage } from '../src/index.ts';

afterEach(cleanup);

describe('SimplePage', () => {
  it('renders the title as the page heading, the actions and the body in a main landmark', () => {
    render(
      <SimplePage title="Acme Portal" actions={<button type="button">Switch</button>}>
        <p>body</p>
      </SimplePage>,
    );
    const main = screen.getByRole('main');
    expect(screen.getByRole('heading', { level: 1, name: 'Acme Portal' })).toBeTruthy();
    expect(main.contains(screen.getByRole('button', { name: 'Switch' }))).toBe(true);
    expect(main.textContent).toContain('body');
  });

  it('renders without actions', () => {
    render(<SimplePage title="T">x</SimplePage>);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});
