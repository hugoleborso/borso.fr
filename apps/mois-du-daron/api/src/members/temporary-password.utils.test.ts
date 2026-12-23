import { describe, expect, it } from 'vitest';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { buildTemporaryPassword, TEMPORARY_PASSWORD_ALPHABET } from './temporary-password.utils';

// @FollowsBlueprint test-pure-unit
describe('buildTemporaryPassword', () => {
  it('draws 12 characters, position by position', () => {
    let position = -1;
    const password = buildTemporaryPassword(() => {
      position += 1;
      return position;
    });
    expect(password).toBe('abcdefghjkmn');
  });

  it('asks for a draw inside the alphabet, up to its last character', () => {
    expect(buildTemporaryPassword((exclusiveMaximum) => exclusiveMaximum - 1)).toBe('9'.repeat(12));
  });

  it('leaves out the characters a person reads back wrongly', () => {
    expect(TEMPORARY_PASSWORD_ALPHABET).not.toMatch(/[ilo01]/u);
    expect(new Set(TEMPORARY_PASSWORD_ALPHABET).size).toBe(TEMPORARY_PASSWORD_ALPHABET.length);
  });

  it('is long enough to sign in with', () => {
    expect(buildTemporaryPassword(() => 0).length).toBeGreaterThanOrEqual(
      INPUT_BOUNDS.passwordLength.minimum,
    );
  });
});
