import { describe, expect, it } from 'vitest';
import { isCompleteJoinCode, JOIN_CODE_ALPHABET, normalizeJoinCode } from './join-code.core';

// @FollowsBlueprint test-pure-unit
describe('normalizeJoinCode', () => {
  it('reads a code typed in lower case with spaces, dashes and dots as the stored code', () => {
    expect(normalizeJoinCode(' ab-c 2d ')).toBe('ABC2D');
    expect(normalizeJoinCode(' kx7·pq ')).toBe('KX7PQ');
  });
});

describe('isCompleteJoinCode', () => {
  it('accepts a code of exactly five characters', () => {
    expect(isCompleteJoinCode('KX7PQ')).toBe(true);
    expect(isCompleteJoinCode('KX7P')).toBe(false);
    expect(isCompleteJoinCode('KX7PQR')).toBe(false);
  });
});

describe('JOIN_CODE_ALPHABET', () => {
  it('leaves out the characters a person reads back wrongly', () => {
    for (const character of ['I', 'O', '0', '1'])
      expect(JOIN_CODE_ALPHABET).not.toContain(character);
  });
});
