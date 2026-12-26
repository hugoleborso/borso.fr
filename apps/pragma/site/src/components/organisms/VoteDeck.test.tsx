// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { VoteDeck } from './VoteDeck';

const SONG = {
  id: 'song-1',
  title: 'Get Lucky',
  sourceTracks: [],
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

  it('keeps every swipe, and leaves a vertical one to the page once the deck is at its lowest', () => {
    const { card } = showDeck();
    expect([...card.classList]).toEqual(
      expect.arrayContaining(['touch-none', '[@container(height<10.0625rem)]:touch-pan-y']),
    );
    expect(card.parentElement?.classList.contains('@container-size')).toBe(true);
  });
});
