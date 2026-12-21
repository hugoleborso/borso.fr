import { describe, expect, it } from 'vitest';
import {
  readAuthenticationResponse,
  readSignedInPlayerId,
  requireDiscoverableCredential,
} from './account-answer.core';

const ASSERTION = {
  id: 'credential-1',
  rawId: 'credential-1',
  type: 'public-key',
  response: { clientDataJSON: 'c', authenticatorData: 'a', signature: 's' },
};

// @FollowsBlueprint test-pure-unit
describe('readAuthenticationResponse', () => {
  it('reads a passkey assertion the browser sent, with no extension results by default', () => {
    expect(readAuthenticationResponse(ASSERTION)).toEqual({
      ...ASSERTION,
      clientExtensionResults: {},
    });
  });

  it('keeps the authenticator kind and the user handle the browser named', () => {
    const named = {
      ...ASSERTION,
      authenticatorAttachment: 'platform',
      clientExtensionResults: {},
      response: { ...ASSERTION.response, userHandle: 'player-1' },
    };
    expect(readAuthenticationResponse(named)).toEqual(named);
    expect(
      readAuthenticationResponse({ ...named, authenticatorAttachment: 'cross-platform' }),
    ).toEqual({ ...named, authenticatorAttachment: 'cross-platform' });
  });

  it.each([
    ['a body with no response', { id: 'credential-1' }],
    ['an empty id', { ...ASSERTION, id: '' }],
    ['an empty raw id', { ...ASSERTION, rawId: '' }],
    ['another credential type', { ...ASSERTION, type: 'password' }],
    ['an unknown authenticator kind', { ...ASSERTION, authenticatorAttachment: 'usb' }],
    [
      'a response with no signature',
      { ...ASSERTION, response: { clientDataJSON: 'c', authenticatorData: 'a' } },
    ],
    [
      'a response with no client data',
      { ...ASSERTION, response: { authenticatorData: 'a', signature: 's' } },
    ],
    [
      'a response with no authenticator data',
      { ...ASSERTION, response: { clientDataJSON: 'c', signature: 's' } },
    ],
    [
      'a user handle that is not text',
      { ...ASSERTION, response: { ...ASSERTION.response, userHandle: 1 } },
    ],
  ])('answers nothing for %s', (_case, body) => {
    expect(readAuthenticationResponse(body)).toBeNull();
  });
});

describe('readSignedInPlayerId', () => {
  it('reads the user a sign-in opened a session for', () => {
    expect(readSignedInPlayerId({ redirect: false, user: { id: 'player-1' } })).toBe('player-1');
  });

  it('answers nothing when the answer is a redirect with no user', () => {
    expect(readSignedInPlayerId({ redirect: true, url: 'https://accounts.google.com' })).toBeNull();
  });
});

describe('requireDiscoverableCredential', () => {
  it('asks for a credential the phone can offer without a typed name', () => {
    expect(
      requireDiscoverableCredential({
        challenge: 'c',
        authenticatorSelection: { userVerification: 'preferred' },
      }),
    ).toEqual({
      challenge: 'c',
      authenticatorSelection: {
        userVerification: 'preferred',
        residentKey: 'required',
        requireResidentKey: true,
      },
    });
  });
});
