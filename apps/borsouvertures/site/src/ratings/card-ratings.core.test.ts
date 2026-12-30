import { describe, expect, it } from 'vitest';
import type { Skill } from '@/training/training-card.types';
import {
  listAnsweredSkills,
  listSkillsToLoad,
  listSkillsToRate,
  mergeCardRatings,
} from './card-ratings.core';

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

describe('mergeCardRatings', () => {
  it('puts the ratings of every skill in one map', () => {
    const ratingsBySkill = new Map<Skill, ReadonlyMap<string, number>>([
      ['words', new Map([['word:a', 900]])],
      ['vision', new Map([['vision:b', 1000]])],
    ]);
    expect(mergeCardRatings(ratingsBySkill)).toEqual(
      new Map([
        ['word:a', 900],
        ['vision:b', 1000],
      ]),
    );
  });
});

describe('listSkillsToLoad', () => {
  it('leaves out the skills already read, and the blunders the log rates', () => {
    const ratingsBySkill = new Map<Skill, ReadonlyMap<string, number>>([['words', new Map()]]);
    expect(listSkillsToLoad(['words', 'vision', 'blunders', 'tactics'], ratingsBySkill)).toEqual([
      'vision',
      'tactics',
    ]);
  });
});
