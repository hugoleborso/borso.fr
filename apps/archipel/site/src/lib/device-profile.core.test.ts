import { describe, expect, it } from 'vitest';
import {
  composeSeatTokenKey,
  readProfile,
  readSeatToken,
  SEAT_TOKEN_KEY_PREFIX,
  selectNextLanguage,
  withProfileChange,
} from './device-profile.core';

// @FollowsBlueprint test-pure-unit
describe('readProfile', () => {
  it('reads a stored profile', () => {
    expect(
      readProfile(JSON.stringify({ nickname: 'Camille', lastGameCode: 'KX7PQ', language: 'en' })),
    ).toEqual({
      nickname: 'Camille',
      lastGameCode: 'KX7PQ',
      language: 'en',
    });
  });

  it('starts empty without a stored value', () => {
    expect(readProfile(null)).toEqual({ nickname: '', lastGameCode: null, language: 'fr' });
  });

  it('repairs a field of the wrong type', () => {
    expect(
      readProfile(JSON.stringify({ nickname: 4, lastGameCode: 'KX7PQ', language: 'de' })),
    ).toEqual({
      nickname: '',
      lastGameCode: 'KX7PQ',
      language: 'fr',
    });
  });
});

describe('withProfileChange', () => {
  it('changes only the given fields', () => {
    expect(
      withProfileChange(
        { nickname: 'Camille', lastGameCode: null, language: 'fr' },
        { lastGameCode: 'KX7PQ' },
      ),
    ).toEqual({
      nickname: 'Camille',
      lastGameCode: 'KX7PQ',
      language: 'fr',
    });
  });
});

describe('selectNextLanguage', () => {
  it('switches between French and English', () => {
    expect(selectNextLanguage('fr')).toBe('en');
    expect(selectNextLanguage('en')).toBe('fr');
  });
});

describe('seat token', () => {
  it('keys the token by game code', () => {
    expect(composeSeatTokenKey('KX7PQ')).toBe(`${SEAT_TOKEN_KEY_PREFIX}KX7PQ`);
  });

  it('reads an empty stored token as none', () => {
    expect(readSeatToken(null)).toBeNull();
    expect(readSeatToken('')).toBeNull();
    expect(readSeatToken('secret')).toBe('secret');
  });
});
