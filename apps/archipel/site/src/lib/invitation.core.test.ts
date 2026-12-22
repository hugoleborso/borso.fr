import { describe, expect, it } from 'vitest';
import { composeInvitationLink, formatJoinCode } from './invitation.core';

// @FollowsBlueprint test-pure-unit
describe('formatJoinCode', () => {
  it('splits a code after its third letter', () => {
    expect(formatJoinCode('KX7PQ')).toBe('KX7·PQ');
  });

  it('leaves a short code whole', () => {
    expect(formatJoinCode('KX7')).toBe('KX7');
  });
});

describe('composeInvitationLink', () => {
  it('puts the code right after the origin', () => {
    expect(composeInvitationLink('https://archipel.borso.fr', 'KX7PQ')).toBe(
      'https://archipel.borso.fr/KX7PQ',
    );
  });
});
