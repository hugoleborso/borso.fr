import { describe, expect, it } from 'vitest';
import {
  composeSeatTokenKey,
  pickLanguage,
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
      readProfile(
        JSON.stringify({
          nickname: 'Camille',
          lastGameCode: 'KX7PQ',
          language: 'en',
          isVibrating: false,
        }),
      ),
    ).toEqual({
      nickname: 'Camille',
      lastGameCode: 'KX7PQ',
      language: 'en',
      isVibrating: false,
    });
  });

  it('starts empty without a stored value', () => {
    expect(readProfile(null)).toEqual({
      nickname: '',
      lastGameCode: null,
      language: null,
      isVibrating: true,
    });
  });

  it('repairs a field of the wrong type', () => {
    expect(
      readProfile(
        JSON.stringify({ nickname: 4, lastGameCode: 'KX7PQ', language: 'de', isVibrating: 'yes' }),
      ),
    ).toEqual({
      nickname: '',
      lastGameCode: 'KX7PQ',
      language: null,
      isVibrating: true,
    });
  });
});

describe('withProfileChange', () => {
  it('changes only the given fields', () => {
    expect(
      withProfileChange(
        { nickname: 'Camille', lastGameCode: null, language: 'fr', isVibrating: true },
        { lastGameCode: 'KX7PQ' },
      ),
    ).toEqual({
      nickname: 'Camille',
      lastGameCode: 'KX7PQ',
      language: 'fr',
      isVibrating: true,
    });
  });
});

describe('pickLanguage', () => {
  it('keeps the language the player chose, whatever the device says', () => {
    expect(pickLanguage('fr', ['en-US'])).toBe('fr');
  });

  it('follows the first device language the app speaks on a first visit', () => {
    expect(pickLanguage(null, ['de-DE', 'EN-gb', 'fr'])).toBe('en');
    expect(pickLanguage(null, ['fr-CA'])).toBe('fr');
  });

  it('falls back to French when the device speaks no language the app speaks', () => {
    expect(pickLanguage(null, ['de-DE', ''])).toBe('fr');
    expect(pickLanguage(null, [])).toBe('fr');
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
