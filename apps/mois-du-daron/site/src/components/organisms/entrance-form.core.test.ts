import { describe, expect, it } from 'vitest';
import {
  EMPTY_ENTRANCE_VALUES,
  type EntranceValues,
  readEntranceSubmission,
  selectEntranceErrorKeys,
  selectGoalHintKey,
  selectInvalidFields,
} from './entrance-form.core';

const NEWCOMER: EntranceValues = {
  mode: 'sign-up',
  pseudo: 'Papa Perceuse',
  password: 'marteau-42',
  goalPoints: '300',
};

function readWithLength(length: number) {
  return selectInvalidFields({ ...NEWCOMER, password: 'x'.repeat(length) });
}

// @FollowsBlueprint test-pure-unit
describe('readEntranceSubmission', () => {
  it('starts on an account to create, with every field empty', () => {
    expect(EMPTY_ENTRANCE_VALUES).toEqual({
      mode: 'sign-up',
      pseudo: '',
      password: '',
      goalPoints: '',
    });
  });

  it('turns a sign-up into the numbers and the tidy pseudo the API expects', () => {
    expect(
      readEntranceSubmission({ ...NEWCOMER, pseudo: '  Papa   Perceuse ', goalPoints: ' 300 ' }),
    ).toEqual({ ...NEWCOMER, goalPoints: 300 });
  });

  it('reads nothing from a form that holds a refused field', () => {
    expect(readEntranceSubmission(EMPTY_ENTRANCE_VALUES)).toBeNull();
  });

  it('leaves the goal out of a sign-in', () => {
    expect(readEntranceSubmission({ ...NEWCOMER, mode: 'sign-in', pseudo: ' Papa ' })).toEqual({
      mode: 'sign-in',
      pseudo: 'Papa',
      password: 'marteau-42',
    });
  });
});

describe('selectInvalidFields', () => {
  it('accepts a complete sign-up', () => {
    expect(selectInvalidFields(NEWCOMER)).toEqual([]);
  });

  it('names every empty field of a sign-up, in reading order', () => {
    expect(selectInvalidFields(EMPTY_ENTRANCE_VALUES)).toEqual([
      'pseudo',
      'password',
      'goalPoints',
    ]);
  });

  it.each(['1', '9999'])('takes a goal of %s points', (goalPoints) => {
    expect(selectInvalidFields({ ...NEWCOMER, goalPoints })).toEqual([]);
  });

  it.each(['0', '10000', '12.5', '-3', '1e3', 'x10', '10x'])(
    'refuses a goal of %s points',
    (goalPoints) => {
      expect(selectInvalidFields({ ...NEWCOMER, goalPoints })).toEqual(['goalPoints']);
    },
  );

  it('holds a new password to 8 to 128 characters', () => {
    expect(readWithLength(7)).toEqual(['password']);
    expect(readWithLength(8)).toEqual([]);
    expect(readWithLength(128)).toEqual([]);
    expect(readWithLength(129)).toEqual(['password']);
  });

  it('refuses a pseudo with a character the API refuses', () => {
    expect(selectInvalidFields({ ...NEWCOMER, pseudo: 'papa@garage' })).toEqual(['pseudo']);
  });

  it('asks a returning member for a pseudo and a password, and no goal', () => {
    const returning = { ...EMPTY_ENTRANCE_VALUES, mode: 'sign-in' } as const;
    expect(selectInvalidFields(returning)).toEqual(['pseudo', 'password']);
    expect(selectInvalidFields({ ...returning, pseudo: '   ', password: 'x' })).toEqual(['pseudo']);
    expect(selectInvalidFields({ ...returning, pseudo: 'p', password: 'x' })).toEqual([]);
  });
});

describe('selectEntranceErrorKeys', () => {
  it('says nothing before the first try', () => {
    expect(selectEntranceErrorKeys(EMPTY_ENTRANCE_VALUES, null)).toEqual({});
  });

  it('says nothing after a change of mode, until the new one is tried', () => {
    expect(selectEntranceErrorKeys(EMPTY_ENTRANCE_VALUES, 'sign-in')).toEqual({});
  });

  it('says the rule of each refused field of a sign-up', () => {
    expect(selectEntranceErrorKeys(EMPTY_ENTRANCE_VALUES, 'sign-up')).toEqual({
      pseudo: 'entrance.error.pseudo',
      password: 'entrance.error.password',
      goalPoints: 'entrance.error.goal',
    });
  });

  it('says what is missing from a sign-in', () => {
    expect(
      selectEntranceErrorKeys({ ...EMPTY_ENTRANCE_VALUES, mode: 'sign-in' }, 'sign-in'),
    ).toEqual({
      pseudo: 'entrance.error.pseudo-missing',
      password: 'entrance.error.password-missing',
    });
  });
});

describe('selectGoalHintKey', () => {
  it('says until when the goal can change, and that a late one is final', () => {
    expect(selectGoalHintKey('before')).toBe('entrance.goal-hint-open');
    expect(selectGoalHintKey('running')).toBe('entrance.goal-hint-locked');
    expect(selectGoalHintKey('over')).toBe('entrance.goal-hint-locked');
  });
});
