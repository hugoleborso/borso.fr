// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n';
import type { AdminErrorMessage } from './admin-errors.core';
import { RefusalText } from './RefusalText';

const refuseFollow = (...about: string[]): AdminErrorMessage => ({
  key: 'follow.failed',
  about,
  parameters: { summary: '', detail: '', contentType: '', status: '' },
});

// @FollowsBlueprint test-component-render
describe('RefusalText', () => {
  afterEach(cleanup);

  it('names the first runner and counts the others, when their names pass 40 characters', () => {
    render(
      <RefusalText failure={refuseFollow('Maximilien_Robespierre', 'Alexandre_Montgolfier')} />,
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'Maximilien_Robespierre +1 · Follow not saved. Try again.',
    );
  });

  it('says the reason alone, in the small type, where the runner is already named', () => {
    render(<RefusalText failure={refuseFollow('Alice')} isNamedAround />);

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('Follow not saved. Try again.');
    expect(alert.classList.contains('text-[11px]!')).toBe(true);
  });
});
