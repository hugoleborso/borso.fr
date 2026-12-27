import { describe, expect, it } from 'vitest';
import { cutBetweenCharacters, listVisibleCharacters } from './visible-characters.utils';

const FAMILY = '👨‍👩‍👧‍👦';
const FLAG = '🇫🇷';
const DECOMPOSED_E = 'e\u0301';

// @FollowsBlueprint test-pure-unit
describe('listVisibleCharacters', () => {
  it('counts a family, a flag and an accent on its own as one character each', () => {
    expect(listVisibleCharacters(`a${FAMILY}${FLAG}${DECOMPOSED_E}`)).toEqual([
      'a',
      FAMILY,
      FLAG,
      DECOMPOSED_E,
    ]);
  });

  it('finds nothing in an empty text', () => {
    expect(listVisibleCharacters('')).toEqual([]);
  });
});

describe('cutBetweenCharacters', () => {
  it('keeps a text that fits', () => {
    expect(cutBetweenCharacters('abc', 3)).toBe('abc');
  });

  it('stops before the first character that does not fit', () => {
    expect(cutBetweenCharacters('abcd', 3)).toBe('abc');
    expect(cutBetweenCharacters(`ab${FLAG}c`, 5)).toBe('ab');
    expect(cutBetweenCharacters(`ab${FLAG}c`, 6)).toBe(`ab${FLAG}`);
  });
});
