import { describe, expect, it } from 'vitest';
import { isAcceptedRedirectUri } from './redirect-uri.core';

// @FollowsBlueprint test-pure-unit
describe('isAcceptedRedirectUri', () => {
  it.each([
    'https://claude.ai/api/mcp/auth_callback',
    'http://localhost:47823/callback',
    'http://127.0.0.1/callback',
    'http://[::1]:8080/callback',
  ])('accepts %s', (uri) => {
    expect(isAcceptedRedirectUri(uri)).toBe(true);
  });

  it.each([
    ['plain http off the loopback', 'http://example.com/cb'],
    ['a fragment', 'https://claude.ai/callback#fragment'],
    ['an empty fragment', 'https://claude.ai/callback#'],
    ['credentials in the address', 'https://user@claude.ai/callback'],
    ['a password in the address', 'https://:secret@claude.ai/callback'],
    ['a custom scheme', 'vibe://callback'],
    ['another scheme on the loopback', 'ftp://localhost/callback'],
    ['something that is not an address', 'not a url'],
  ])('refuses %s', (_label, uri) => {
    expect(isAcceptedRedirectUri(uri)).toBe(false);
  });
});
