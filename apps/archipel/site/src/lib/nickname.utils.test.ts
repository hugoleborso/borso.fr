import { describe, expect, it } from 'vitest';
import { NICKNAME_VISIBLE_LETTERS, shortenNickname } from './nickname.utils';

// @FollowsBlueprint test-pure-unit
describe('shortenNickname', () => {
  it('keeps a nickname that fits', () => {
    expect(shortenNickname('Camille')).toBe('Camille');
    expect(shortenNickname('a'.repeat(NICKNAME_VISIBLE_LETTERS))).toBe(
      'a'.repeat(NICKNAME_VISIBLE_LETTERS),
    );
  });

  it('cuts a long nickname and marks the cut', () => {
    expect(shortenNickname('Bartholomew the Great')).toBe('Bartholome…');
  });

  it('counts an emoji made of several code points as one letter', () => {
    const family = '👨‍👩‍👧';
    expect(shortenNickname(family.repeat(NICKNAME_VISIBLE_LETTERS))).toBe(
      family.repeat(NICKNAME_VISIBLE_LETTERS),
    );
  });
});
