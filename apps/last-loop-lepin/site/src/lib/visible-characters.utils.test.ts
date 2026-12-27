import { afterEach, describe, expect, it, vi } from 'vitest';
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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('in a browser without Intl.Segmenter', () => {
  it('still loads, and cuts by code points', async () => {
    vi.stubGlobal('Intl', {});
    vi.resetModules();
    const fresh = await import('./visible-characters.utils');
    expect(fresh.listVisibleCharacters('a🏃b')).toEqual(['a', '🏃', 'b']);
    expect(fresh.cutBetweenCharacters('a🏃b', 2)).toBe('a');
  });
});

describe('in a browser with Intl.Segmenter', () => {
  it('builds it at the first text, and once', async () => {
    const build = vi.fn<() => void>();
    class CountedSegmenter extends Intl.Segmenter {
      constructor(...settings: ConstructorParameters<typeof Intl.Segmenter>) {
        super(...settings);
        build();
      }
    }
    vi.stubGlobal('Intl', { Segmenter: CountedSegmenter });
    vi.resetModules();
    const fresh = await import('./visible-characters.utils');
    expect(build).not.toHaveBeenCalled();
    fresh.listVisibleCharacters('a');
    fresh.listVisibleCharacters('b');
    expect(build).toHaveBeenCalledTimes(1);
  });
});
