// @vitest-environment jsdom

import { CONCERT_CAPACITY_MAX } from '@domain/input-limits.core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { ConcertEditForm } from './ConcertEditForm';

// @FollowsBlueprint test-component-render
describe('ConcertEditForm', () => {
  afterEach(cleanup);

  it.each([
    ['1000000', String(CONCERT_CAPACITY_MAX)],
    ['250', '250'],
    ['', ''],
  ])('saves a typed capacity of "%s" as "%s"', async (typed, saved) => {
    const onSubmit = vi.fn();
    render(
      <ConcertEditForm
        members={[]}
        initial={{ venue: 'Le Petit Bain', capacity: '120', friends: {} }}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: typed } });
    fireEvent.click(screen.getByRole('button', { name: /enregistrer|save/iu }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        venue: 'Le Petit Bain',
        capacity: saved,
        friends: {},
      }),
    );
  });
});
