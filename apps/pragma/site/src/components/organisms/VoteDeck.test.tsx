// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { stubLayout } from '../molecules/layout.test-utils';
import { VoteDeck } from './VoteDeck';

const SONG = {
  id: 'song-1',
  title: 'Get Lucky',
  artist: 'Daft Punk',
  deezerAlbumId: null,
  createdAt: '2026-12-01T00:00:00.000Z',
};

function showDeck() {
  const onScore = vi.fn();
  render(
    <VoteDeck
      songs={[SONG]}
      lastScoredAt={null}
      remainingPoints={10}
      pointsBySongId={{}}
      cardIndex={0}
      onAdvance={() => undefined}
      onScore={onScore}
      onExhausted={() => undefined}
    />,
  );
  const card = screen.getByRole('group');
  card.setPointerCapture = () => undefined;
  card.getBoundingClientRect = () => new DOMRect(0, 0, 320, 240);
  fireEvent.pointerDown(card, { pointerId: 1, clientX: 160, clientY: 120 });
  fireEvent.pointerMove(card, { pointerId: 1, clientX: 310, clientY: 120 });
  return { card, onScore };
}

// @FollowsBlueprint test-component-render
describe('the card of a vote', () => {
  afterEach(cleanup);

  it('gives its points once it is let go', () => {
    const { card, onScore } = showDeck();
    fireEvent.pointerUp(card, { pointerId: 1 });
    expect(onScore).toHaveBeenCalledOnce();
  });

  it('gives none when the browser takes the finger to scroll the page', () => {
    const { card, onScore } = showDeck();
    fireEvent.pointerCancel(card, { pointerId: 1 });
    fireEvent.pointerUp(card, { pointerId: 1 });
    expect(onScore).not.toHaveBeenCalled();
    expect(card.style.transform).toContain('translate(0px)');
  });

  it.each([
    ['keeps every swipe while the page fits', 600, 'touch-none'],
    ['leaves a vertical swipe to a page that is too tall', 900, 'touch-pan-y'],
  ])('%s', (_case, scrollHeight, touchClass) => {
    const restoreLayout = stubLayout({ clientHeight: 600, scrollHeight });
    const { card } = showDeck();
    restoreLayout();
    expect(card.classList.contains(touchClass)).toBe(true);
  });
});
