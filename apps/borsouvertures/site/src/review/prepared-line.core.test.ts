import { expect, it } from 'vitest';
import { buildExampleDeck } from '@/decks/deck.test-utils';
import type { LineProgress } from './line-progress.core';
import { listPreparedCardIds, prepareLines } from './prepared-line.core';

function buildProgress(deckId: string, lineName: string, isLearned: boolean): LineProgress {
  return { deckId, lineName, isLearned, dueCardIds: [], askedFromDay: null, lastPlayedAt: '' };
}

// @FollowsBlueprint test-pure-unit
it('gathers the moves of each line asked, in order, and whether it is learned', () => {
  const deck = buildExampleDeck();
  const progress = [
    buildProgress(deck.id, 'Main line', false),
    buildProgress(deck.id, 'Lasker Trap', true),
  ];
  const lines = prepareLines(
    [deck],
    [
      { deckId: deck.id, lineName: 'Lasker Trap' },
      { deckId: deck.id, lineName: 'Main line' },
    ],
    progress,
  );
  expect(lines.map(({ line, moves, isLearned }) => [line.name, moves.length, isLearned])).toEqual([
    ['Lasker Trap', 10, true],
    ['Main line', 8, false],
  ]);
  expect(lines[0]?.deck).toBe(deck);
});

it('drops a line that is gone, or whose deck is gone', () => {
  const deck = buildExampleDeck();
  const refs = [
    { deckId: deck.id, lineName: 'Removed' },
    { deckId: 'gone', lineName: 'Main line' },
  ];
  expect(prepareLines([deck], refs, [])).toEqual([]);
});

it('lists the cards of the reader moves only', () => {
  const deck = buildExampleDeck();
  const lines = prepareLines([deck], [{ deckId: deck.id, lineName: 'Main line' }], []);
  expect(listPreparedCardIds(lines)).toEqual(deck.cards.slice(0, 4).map((card) => card.cardId));
});
