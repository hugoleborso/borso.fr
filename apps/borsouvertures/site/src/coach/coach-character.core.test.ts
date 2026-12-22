import { describe, expect, it } from 'vitest';
import {
  COACH_CHARACTERS,
  DEFAULT_COACH_CHARACTER_ID,
  isCoachCharacterId,
} from './coach-character.core';

// @FollowsBlueprint test-pure-unit
describe('COACH_CHARACTERS', () => {
  it('names four characters, each with its personality', () => {
    expect(COACH_CHARACTERS).toEqual({
      fighter: { id: 'fighter', name: 'Bagarre', personalityKey: 'coach.character.fighter' },
      crown: { id: 'crown', name: 'Majesté', personalityKey: 'coach.character.crown' },
      flame: { id: 'flame', name: 'Braise', personalityKey: 'coach.character.flame' },
      grenadine: {
        id: 'grenadine',
        name: 'Grenadine',
        personalityKey: 'coach.character.grenadine',
      },
    });
    expect(DEFAULT_COACH_CHARACTER_ID).toBe('flame');
  });
});

describe('isCoachCharacterId', () => {
  it('knows the four characters and nothing else', () => {
    expect(['fighter', 'crown', 'flame', 'grenadine'].every(isCoachCharacterId)).toBe(true);
    expect(['toString', 'Flame', '', null, 3, ['flame']].some(isCoachCharacterId)).toBe(false);
  });
});
