import { describe, expect, it } from 'vitest';
import { buildPasswordResetLink, readPasswordResetToken } from './password-reset-link.core';

// @FollowsBlueprint test-pure-unit
describe('buildPasswordResetLink', () => {
  it('opens the account page of the site with the token', () => {
    expect(buildPasswordResetLink('abc', 'https://example.fr')).toBe(
      'https://example.fr/compte?reset=abc',
    );
  });
});

describe('readPasswordResetToken', () => {
  it('reads back the token the link carries, whatever its characters', () => {
    const link = new URL(buildPasswordResetLink('a b&c', 'https://example.fr'));
    expect(readPasswordResetToken(link.search)).toBe('a b&c');
  });

  it('reads no token from an address without one, nor from an empty one', () => {
    expect(readPasswordResetToken('')).toBeNull();
    expect(readPasswordResetToken('?reset=')).toBeNull();
    expect(readPasswordResetToken('?other=abc')).toBeNull();
  });
});
