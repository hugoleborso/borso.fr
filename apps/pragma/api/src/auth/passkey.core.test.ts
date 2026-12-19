import { describe, expect, it } from 'vitest';
import { isWebauthnResponse, readCredentialIdOfResponse } from './passkey.core';

// @FollowsBlueprint test-pure-unit
describe('a passkey answer from the browser', () => {
  it('is read when it names its credential twice, as a WebAuthn answer does', () => {
    expect(isWebauthnResponse({ id: 'credential', rawId: 'credential', type: 'public-key' })).toBe(
      true,
    );
  });

  it('is refused when it misses either name, names it empty, or is not an object', () => {
    expect(isWebauthnResponse({ id: 'credential' })).toBe(false);
    expect(isWebauthnResponse({ rawId: 'credential' })).toBe(false);
    expect(isWebauthnResponse({ id: '', rawId: 'credential' })).toBe(false);
    expect(isWebauthnResponse({ id: 'credential', rawId: '' })).toBe(false);
    expect(isWebauthnResponse('credential')).toBe(false);
    expect(isWebauthnResponse(null)).toBe(false);
  });

  it('names the credential an answer was signed with, or nothing when it cannot be read', () => {
    expect(readCredentialIdOfResponse({ id: 'credential', rawId: 'credential' })).toBe(
      'credential',
    );
    expect(readCredentialIdOfResponse({ id: 'credential' })).toBeNull();
  });
});
