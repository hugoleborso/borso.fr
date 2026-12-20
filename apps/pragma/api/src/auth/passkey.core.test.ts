import { describe, expect, it } from 'vitest';
import { readCredentialIdOfResponse, readPasskeyAuthenticationResponse } from './passkey.core';

const ASSERTION = {
  clientDataJSON: 'client-data',
  authenticatorData: 'authenticator-data',
  signature: 'signature',
};
const AUTHENTICATION_ANSWER = {
  id: 'credential',
  rawId: 'credential',
  type: 'public-key',
  clientExtensionResults: {},
  response: { ...ASSERTION, userHandle: 'member' },
};

// @FollowsBlueprint test-pure-unit
describe('a passkey answer from the browser', () => {
  it('is read whole when it carries the signed assertion a WebAuthn sign-in answers', () => {
    expect(readPasskeyAuthenticationResponse(AUTHENTICATION_ANSWER)).toEqual(AUTHENTICATION_ANSWER);
  });

  it('is refused when it misses a name, a part of the assertion, its extension results, or the credential type', () => {
    const { id: _id, ...withoutId } = AUTHENTICATION_ANSWER;
    const { rawId: _rawId, ...withoutRawId } = AUTHENTICATION_ANSWER;
    const { clientExtensionResults: _results, ...withoutExtensionResults } = AUTHENTICATION_ANSWER;
    const answers: readonly unknown[] = [
      withoutId,
      withoutRawId,
      withoutExtensionResults,
      { ...AUTHENTICATION_ANSWER, id: '' },
      { ...AUTHENTICATION_ANSWER, rawId: '' },
      { ...AUTHENTICATION_ANSWER, type: 'password' },
      { id: 'credential', rawId: 'credential', type: 'public-key' },
      { ...AUTHENTICATION_ANSWER, response: { ...ASSERTION, clientDataJSON: '' } },
      { ...AUTHENTICATION_ANSWER, response: { ...ASSERTION, authenticatorData: '' } },
      { ...AUTHENTICATION_ANSWER, response: { ...ASSERTION, signature: '' } },
      'credential',
      null,
    ];

    expect(answers.map(readPasskeyAuthenticationResponse)).toEqual(answers.map(() => null));
  });

  it('names the credential an answer was signed with, or nothing when it cannot be read', () => {
    expect(readCredentialIdOfResponse({ id: 'credential', rawId: 'credential' })).toBe(
      'credential',
    );
    expect(readCredentialIdOfResponse({ id: 'credential' })).toBeNull();
    expect(readCredentialIdOfResponse({ id: '', rawId: 'credential' })).toBeNull();
    expect(readCredentialIdOfResponse({ id: 'credential', rawId: '' })).toBeNull();
  });
});
