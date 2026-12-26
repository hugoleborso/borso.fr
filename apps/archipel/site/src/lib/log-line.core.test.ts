import type { HandCardCounts } from '@domain/board/board.types';
import { describe, expect, it } from 'vitest';
import type { LogPart } from './log-entries.core';
import { countDrawnCopies, isLineCrowded } from './log-line.core';

const gain = (seat: 1 | null, counts: readonly number[]): LogPart => ({
  kind: 'gain',
  seat,
  cards: counts.map((count) => ({ card: 'wood', count })),
});

const trade = (receive: HandCardCounts): LogPart[] => [
  { kind: 'cards', cards: { wood: 2 } },
  { kind: 'swap' },
  { kind: 'cards', cards: receive },
];

// @FollowsBlueprint test-pure-unit
describe('countDrawnCopies', () => {
  it('draws one or two cards of a kind, and one with its count from three', () => {
    expect([1, 2, 3, 7].map(countDrawnCopies)).toEqual([1, 2, 1, 1]);
  });
});

describe('isLineCrowded', () => {
  it('is crowded from a fourth drawn card, on both sides of a trade together', () => {
    expect(isLineCrowded(trade({ ore: 5 }))).toBe(false);
    expect(isLineCrowded(trade({ ore: 2 }))).toBe(true);
  });

  it('counts the face of another seat as a card', () => {
    expect(isLineCrowded([gain(null, [1, 1, 1])])).toBe(false);
    expect(isLineCrowded([gain(1, [2])])).toBe(false);
    expect(isLineCrowded([gain(1, [1, 1, 1])])).toBe(true);
    expect(isLineCrowded([{ kind: 'dice', dice: [3, 4] }])).toBe(false);
  });
});
