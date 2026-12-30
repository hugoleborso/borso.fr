import { describe, expect, it } from 'vitest';
import {
  describeEntranceForm,
  EMPTY_ENTRANCE_VALUES,
  isAttemptOf,
  type EntranceValues,
  readEntranceSubmission,
  selectEntranceErrorKeys,
  selectInvalidFields,
} from './entrance-form.core';

const NEWCOMER: EntranceValues = {
  mode: 'sign-up',
  pseudo: 'Papa Perceuse',
  password: 'marteau-42',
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
    });
  });

  it('turns a sign-up into the tidy pseudo the API expects', () => {
    expect(readEntranceSubmission({ ...NEWCOMER, pseudo: '  Papa   Perceuse ' })).toEqual(NEWCOMER);
  });

  it('reads nothing from a form that holds a refused field', () => {
    expect(readEntranceSubmission(EMPTY_ENTRANCE_VALUES)).toBeNull();
  });

  it('reads a sign-in', () => {
    expect(readEntranceSubmission({ ...NEWCOMER, mode: 'sign-in', pseudo: ' Papa ' })).toEqual({
      mode: 'sign-in',
      pseudo: 'Papa',
      password: 'marteau-42',
    });
  });
});

describe('isAttemptOf', () => {
  const attempt = { pseudo: NEWCOMER.pseudo, password: NEWCOMER.password };

  it('knows the attempt made with the values on screen', () => {
    expect(isAttemptOf(attempt, NEWCOMER)).toBe(true);
  });

  it.each([
    { change: 'no attempt', attempted: undefined, values: NEWCOMER },
    { change: 'another pseudo', attempted: attempt, values: { ...NEWCOMER, pseudo: 'Perceuse' } },
    {
      change: 'another password',
      attempted: attempt,
      values: { ...NEWCOMER, password: 'marteau-43' },
    },
    { change: 'an emptied form', attempted: undefined, values: EMPTY_ENTRANCE_VALUES },
  ])('forgets it after $change', ({ attempted, values }) => {
    expect(isAttemptOf(attempted, values)).toBe(false);
  });
});

describe('selectInvalidFields', () => {
  it('accepts a complete sign-up', () => {
    expect(selectInvalidFields(NEWCOMER)).toEqual([]);
  });

  it('names every empty field of a sign-up, in reading order', () => {
    expect(selectInvalidFields(EMPTY_ENTRANCE_VALUES)).toEqual(['pseudo', 'password']);
  });

  it('holds a new password to 8 to 128 characters', () => {
    expect(readWithLength(7)).toEqual(['password']);
    expect(readWithLength(8)).toEqual([]);
    expect(readWithLength(128)).toEqual([]);
    expect(readWithLength(129)).toEqual(['password']);
  });

  it('refuses a pseudo with a character the API refuses', () => {
    expect(selectInvalidFields({ ...NEWCOMER, pseudo: 'papa@garage' })).toEqual(['pseudo']);
  });

  it('asks a returning member for a pseudo and a password', () => {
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

describe('describeEntranceForm', () => {
  const IDLE = { variables: undefined, error: null, isPending: false };
  const REFUSED = {
    variables: { pseudo: NEWCOMER.pseudo, password: NEWCOMER.password },
    error: 'refused',
    isPending: false,
  };
  const FACTS = { values: NEWCOMER, submittedMode: null, signUp: IDLE, signIn: IDLE };
  const RETURNING: EntranceValues = { ...NEWCOMER, mode: 'sign-in' };

  it('is free, with nothing to say, before the first try', () => {
    expect(describeEntranceForm(FACTS)).toEqual({
      isSignUp: true,
      errorKeys: {},
      isPending: false,
      failure: null,
    });
    expect(describeEntranceForm({ ...FACTS, values: RETURNING }).isSignUp).toBe(false);
  });

  it('waits while either request is on its way', () => {
    const sending = { ...IDLE, isPending: true };
    expect(describeEntranceForm({ ...FACTS, signUp: sending }).isPending).toBe(true);
    expect(describeEntranceForm({ ...FACTS, signIn: sending }).isPending).toBe(true);
  });

  it('says the refusal of the mode on screen, for the values on screen', () => {
    expect(describeEntranceForm({ ...FACTS, signUp: REFUSED }).failure).toBe('refused');
    expect(describeEntranceForm({ ...FACTS, signIn: REFUSED }).failure).toBeNull();
    const returning = { ...FACTS, values: RETURNING };
    expect(describeEntranceForm({ ...returning, signIn: REFUSED }).failure).toBe('refused');
    expect(describeEntranceForm({ ...returning, signUp: REFUSED }).failure).toBeNull();
    const retyped = { ...NEWCOMER, password: 'marteau-43' };
    expect(describeEntranceForm({ ...FACTS, values: retyped, signUp: REFUSED }).failure).toBeNull();
  });

  it('names the refused fields once the mode was tried', () => {
    const values = { ...NEWCOMER, password: '' };
    expect(describeEntranceForm({ ...FACTS, values, submittedMode: 'sign-up' }).errorKeys).toEqual({
      password: 'entrance.error.password',
    });
  });
});
