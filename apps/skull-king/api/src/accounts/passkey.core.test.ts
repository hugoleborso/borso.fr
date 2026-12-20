import { describe, expect, it } from 'vitest';
import { readAuthenticationResponse, requireDiscoverableCredential } from './passkey.core';

const ASSERTION = {
  id: 'credential-1',
  rawId: 'credential-1',
  type: 'public-key',
  authenticatorAttachment: 'platform',
  clientExtensionResults: {},
  response: {
    clientDataJSON: 'client-data',
    authenticatorData: 'authenticator-data',
    signature: 'signature',
    userHandle: 'user-handle',
  },
} as const;

// @FollowsBlueprint test-pure-unit
describe('readAuthenticationResponse', () => {
  it('reads what the browser answers to a sign-in', () => {
    expect(readAuthenticationResponse(ASSERTION)).toEqual(ASSERTION);
  });

  it('reads an answer that carries no attachment, user handle or extension results', () => {
    const { authenticatorAttachment, clientExtensionResults, ...bare } = ASSERTION;
    const { userHandle, ...response } = ASSERTION.response;
    expect(readAuthenticationResponse({ ...bare, response })).toEqual({
      ...bare,
      clientExtensionResults: {},
      response,
    });
  });

  it('refuses an answer that is not a passkey assertion', () => {
    expect(readAuthenticationResponse('not-a-passkey')).toBeNull();
    expect(readAuthenticationResponse({ ...ASSERTION, id: '' })).toBeNull();
    expect(readAuthenticationResponse({ ...ASSERTION, rawId: '' })).toBeNull();
    expect(readAuthenticationResponse({ ...ASSERTION, type: 'password' })).toBeNull();
    expect(readAuthenticationResponse({ ...ASSERTION, authenticatorAttachment: 'usb' })).toBeNull();
    expect(readAuthenticationResponse({ ...ASSERTION, response: {} })).toBeNull();
  });
});

describe('requireDiscoverableCredential', () => {
  it('asks for a passkey the phone keeps, so signing in needs no name', () => {
    expect(
      requireDiscoverableCredential({
        challenge: 'a-challenge',
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
      }),
    ).toEqual({
      challenge: 'a-challenge',
      authenticatorSelection: {
        residentKey: 'required',
        requireResidentKey: true,
        userVerification: 'preferred',
      },
    });
  });

  it('asks for it when the options name no authenticator at all', () => {
    expect(requireDiscoverableCredential({ challenge: 'a-challenge' })).toEqual({
      challenge: 'a-challenge',
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true },
    });
  });
});
