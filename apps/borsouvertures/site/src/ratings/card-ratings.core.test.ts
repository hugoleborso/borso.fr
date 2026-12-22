import { describe, expect, it } from 'vitest';
import { buildAnalysis, buildBlunder, buildPlayedGame } from '@/games/games.test-utils';
import type { Skill } from '@/training/training-card.types';
import {
  listAnsweredSkills,
  listGameBlunders,
  listSkillsToRate,
  mergeCardRatings,
  rateGameBlunders,
} from './card-ratings.core';

const GAME = buildPlayedGame({ readerRating: 1310 });
const POSITION = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -';

// @FollowsBlueprint test-pure-unit
describe('listAnsweredSkills', () => {
  it('names each skill of the log once, without the deck cards nor the replayed games', () => {
    const cardIds = ['vision:a', 'tactic:b', 'vision:c', `move:deck:${POSITION}`, 'game:d'];
    expect(listAnsweredSkills(cardIds.map((cardId) => ({ cardId })))).toEqual([
      'tactics',
      'vision',
    ]);
    expect(listAnsweredSkills([])).toEqual([]);
  });
});

describe('listSkillsToRate', () => {
  it('adds the asked skill, always in the same order', () => {
    const events = [{ cardId: 'vision:a' }];
    expect(listSkillsToRate(events, 'tactics')).toEqual(['tactics', 'vision']);
    expect(listSkillsToRate(events, 'vision')).toEqual(['vision']);
  });
});

describe('listGameBlunders', () => {
  it('reads the blunders of the known games', () => {
    const analyses = [buildAnalysis(), buildAnalysis({ id: 'another-game' })];
    expect(listGameBlunders([GAME], analyses)).toEqual([
      {
        game: GAME,
        cardId: 'blunder:chesscom-live-1001-5',
        analysedAt: '2026-12-11T08:00:00.000Z',
      },
    ]);
  });
});

describe('rateGameBlunders', () => {
  it('gives each blunder the rating the reader had in that game', () => {
    const analysis = buildAnalysis({ blunders: [buildBlunder(), buildBlunder({ ply: 3 })] });
    expect(rateGameBlunders([GAME], [analysis])).toEqual(
      new Map([
        ['blunder:chesscom-live-1001-5', 1310],
        ['blunder:chesscom-live-1001-3', 1310],
      ]),
    );
  });
});

describe('mergeCardRatings', () => {
  it('puts the ratings of every skill in one map', () => {
    const ratingsBySkill = new Map<Skill, ReadonlyMap<string, number>>([
      ['words', new Map([['word:a', 900]])],
      ['vision', new Map([['vision:b', 1000]])],
    ]);
    expect(mergeCardRatings(ratingsBySkill, new Map([['blunder:c', 1310]]))).toEqual(
      new Map([
        ['word:a', 900],
        ['vision:b', 1000],
        ['blunder:c', 1310],
      ]),
    );
  });
});
