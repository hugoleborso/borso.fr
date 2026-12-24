// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { ListenRow } from './ListenRow';

const LINKS = ['one', 'two', 'three', 'four'].map((name) => ({
  provider: 'deezer' as const,
  address: `https://www.deezer.com/track/${name}`,
}));

function listHiddenNames(): boolean[] {
  return screen
    .getAllByRole('link', { name: 'Deezer' })
    .map((link) => link.querySelector('.max-sm\\:sr-only') !== null);
}

// @FollowsBlueprint test-component-render
describe('ListenRow', () => {
  afterEach(cleanup);

  it('names up to three players on a phone', () => {
    render(<ListenRow links={LINKS.slice(0, 3)} />);
    expect(listHiddenNames()).toEqual([false, false, false]);
  });

  it('keeps one row of logos on a phone past three, each still named to a screen reader', () => {
    render(<ListenRow links={LINKS} />);
    expect(listHiddenNames()).toEqual([true, true, true, true]);
  });

  it('draws nothing without a link', () => {
    const { container } = render(<ListenRow links={[]} />);
    expect(container.innerHTML).toBe('');
  });
});
