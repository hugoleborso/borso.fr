import { describe, expect, it } from 'vitest';
import type { ReviewOutcome } from '@domain/review-event.core';
import { buildAnalysis, buildBlunder, buildPlayedGame } from './games.test-utils';
import { selectGamesFullyReplayed } from './replayed-games.core';

const GAMES = [buildPlayedGame()];
const TWO_BLUNDERS = [
  buildAnalysis({ blunders: [buildBlunder({ ply: 3 }), buildBlunder({ ply: 5 })] }),
];

function answer(cardId: string, outcome: ReviewOutcome = 'recalled') {
  return { cardId, outcome };
}

const BOTH_RECALLED = [
  answer('blunder:chesscom-live-1001-3'),
  answer('blunder:chesscom-live-1001-5'),
];

// @FollowsBlueprint test-pure-unit
describe('selectGamesFullyReplayed', () => {
  it('names a game once each of its blunders was recalled', () => {
    expect(selectGamesFullyReplayed(BOTH_RECALLED, TWO_BLUNDERS, GAMES)).toEqual([
      'game:chesscom-live-1001',
    ]);
  });

  it('waits for the last one, and a missed answer is not enough', () => {
    expect(selectGamesFullyReplayed(BOTH_RECALLED.slice(1), TWO_BLUNDERS, GAMES)).toEqual([]);
    const missed = [...BOTH_RECALLED.slice(1), answer('blunder:chesscom-live-1001-3', 'missed')];
    expect(selectGamesFullyReplayed(missed, TWO_BLUNDERS, GAMES)).toEqual([]);
  });

  it('names it only once', () => {
    const events = [...BOTH_RECALLED, answer('game:chesscom-live-1001')];
    expect(selectGamesFullyReplayed(events, TWO_BLUNDERS, GAMES)).toEqual([]);
  });

  it('asks nothing for a blunder played in a hurry', () => {
    const hurried = buildPlayedGame({ clockSecondsByPly: [60, 9, 50, 40, 40, 30, 30] });
    expect(selectGamesFullyReplayed(BOTH_RECALLED.slice(1), TWO_BLUNDERS, [hurried])).toEqual([
      'game:chesscom-live-1001',
    ]);
  });

  it('gives nothing for a game without a blunder, or not analysed', () => {
    expect(selectGamesFullyReplayed([], [buildAnalysis({ blunders: [] })], GAMES)).toEqual([]);
    expect(selectGamesFullyReplayed(BOTH_RECALLED, [], GAMES)).toEqual([]);
  });
});
