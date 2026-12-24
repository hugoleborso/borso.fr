// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SeatDisc } from './SeatDisc';

// @FollowsBlueprint test-component-render
describe('SeatDisc', () => {
  afterEach(() => {
    cleanup();
  });

  it('writes the initial of a seat with no colour in dark ink on the sea, never cream on sea', () => {
    const { container } = render(<SeatDisc nickname="théo" colour={null} />);
    const disc = container.querySelector('span');
    expect(disc?.textContent).toBe('T');
    expect(disc?.className).toContain('bg-shoal-near');
    expect(disc?.className).toContain('text-ink');
    expect(disc?.className).not.toContain('text-on-dark');
  });

  it('paints a coloured seat with its own colours', () => {
    const { container } = render(<SeatDisc nickname="Léa" colour="blue" />);
    const disc = container.querySelector('span');
    expect(disc?.className).not.toContain('bg-shoal');
    expect(disc?.getAttribute('style')).toContain('background-color');
  });
});
