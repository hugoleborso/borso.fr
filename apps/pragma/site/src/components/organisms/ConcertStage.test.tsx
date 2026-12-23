import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { ConcertStage } from './ConcertStage';

// @FollowsBlueprint test-component-render
describe('ConcertStage', () => {
  afterEach(cleanup);

  it('stacks its two rows of buttons in one column, so they never meet on a low stage', () => {
    render(
      <MemoryRouter>
        <ConcertStage
          bridge={{ attach: () => undefined, show: vi.fn(), fly: vi.fn() }}
          load="ready"
          scenery={{
            selected: null,
            litObjects: null,
            listedObjects: [],
            areCablesShown: true,
            areMusiciansShown: true,
          }}
          labels={[]}
          layers={{ cables: true, names: true, musicians: true }}
          back={{ to: '/sessions', label: 'Sessions' }}
          isFullScreen={false}
          onLayerToggle={vi.fn()}
          onFullScreenToggle={vi.fn()}
        />
      </MemoryRouter>,
    );
    const rows = screen.getAllByRole('group');
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row) => row.parentElement)).size).toBe(1);
    expect(rows[0]?.parentElement?.classList.contains('flex-col')).toBe(true);
    expect(rows.some((row) => row.classList.contains('absolute'))).toBe(false);
  });
});
