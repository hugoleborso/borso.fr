import { describe, expect, it } from 'vitest';
import {
  describePasskeySignInFailure,
  isChallengeUsable,
  isWebauthnResponse,
  parseStoredTransports,
  readAuthenticationResponse,
  readChallengeFromResponse,
  readCredentialIdFromResponse,
  readTransportsFromResponse,
  selectConsentChallengeIdentifier,
  toRecord,
  withKnownTransports,
} from './passkey.core';

function encodeClientData(payload: unknown): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

// @FollowsBlueprint test-pure-unit
describe('passkey.core', () => {
  it('reads the challenge the options object carries directly', () => {
    expect(readChallengeFromResponse({ challenge: 'abc' })).toBe('abc');
  });

  it('reads the challenge out of a browser response', () => {
    const response = { response: { clientDataJSON: encodeClientData({ challenge: 'xyz' }) } };
    expect(readChallengeFromResponse(response)).toBe('xyz');
  });

  it('answers null for a value that is not an object', () => {
    expect(readChallengeFromResponse('nope')).toBeNull();
    expect(readChallengeFromResponse(null)).toBeNull();
  });

  it('answers null when the response carries no client data', () => {
    expect(readChallengeFromResponse({ response: {} })).toBeNull();
  });

  it('answers null when the client data is not decodable JSON', () => {
    expect(readChallengeFromResponse({ response: { clientDataJSON: '####' } })).toBeNull();
  });

  it('answers null when the decoded client data carries no challenge', () => {
    expect(
      readChallengeFromResponse({ response: { clientDataJSON: encodeClientData({ a: 1 }) } }),
    ).toBeNull();
  });

  it('reads a credential identifier', () => {
    expect(readCredentialIdFromResponse({ id: 'credential-1' })).toBe('credential-1');
    expect(readCredentialIdFromResponse({ id: '' })).toBeNull();
    expect(readCredentialIdFromResponse(42)).toBeNull();
  });

  it('keeps only the stored transports the specification names', () => {
    expect(parseStoredTransports('usb,carrier-pigeon,internal')).toEqual(['usb', 'internal']);
  });

  it('answers an empty list for a passkey stored without transports', () => {
    expect(parseStoredTransports('')).toEqual([]);
    expect(parseStoredTransports(null)).toEqual([]);
  });

  it('recognises a browser response by its identifier fields', () => {
    expect(isWebauthnResponse({ id: 'a', rawId: 'a' })).toBe(true);
    expect(isWebauthnResponse({ id: 'a' })).toBe(false);
    expect(isWebauthnResponse(null)).toBe(false);
  });
});

describe('isWebauthnResponse needs both identifiers', () => {
  it('refuses a response carrying only a raw identifier', () => {
    expect(isWebauthnResponse({ rawId: 'a' })).toBe(false);
  });
});

describe('isChallengeUsable', () => {
  const NOW = 1_700_000_000_000;

  it('accepts an unexpired challenge', () => {
    expect(isChallengeUsable({ expiresAt: new Date(NOW + 1) }, NOW)).toBe(true);
  });

  it('refuses a challenge at its expiry instant', () => {
    expect(isChallengeUsable({ expiresAt: new Date(NOW) }, NOW)).toBe(false);
  });

  it('refuses a challenge that was never issued or already used', () => {
    expect(isChallengeUsable(null, NOW)).toBe(false);
  });
});

describe('selectConsentChallengeIdentifier', () => {
  it('keeps a consent challenge apart from the challenges of sign-in', () => {
    expect(selectConsentChallengeIdentifier('abc')).toBe('talos-consent:abc');
  });
});

describe('readTransportsFromResponse', () => {
  it('keeps the known transports the authenticator declared', () => {
    expect(
      readTransportsFromResponse({ response: { transports: ['internal', 'pigeon', 'hybrid'] } }),
    ).toEqual(['internal', 'hybrid']);
  });

  it('answers an empty list when the response declares none', () => {
    expect(readTransportsFromResponse({ response: {} })).toEqual([]);
  });
});

describe('toRecord', () => {
  it('reads an object and refuses anything else', () => {
    expect(toRecord({ a: 1 })).toEqual({ a: 1 });
    expect(toRecord('a')).toBeNull();
  });
});

describe('withKnownTransports', () => {
  it('keeps only the known transports the authenticator declared', () => {
    expect(
      withKnownTransports({ id: 'a', response: { transports: ['internal', 'pigeon'], x: 1 } }),
    ).toEqual({ id: 'a', response: { transports: ['internal'], x: 1 } });
  });

  it('declares no transport for a response that named none', () => {
    expect(withKnownTransports({ response: {} })).toEqual({ response: { transports: [] } });
  });

  it('leaves a response without an inner response untouched', () => {
    expect(withKnownTransports({ id: 'a' })).toEqual({ id: 'a' });
  });
});

describe('readAuthenticationResponse', () => {
  const ASSERTION = {
    id: 'credential-1',
    rawId: 'credential-1',
    type: 'public-key',
    response: { clientDataJSON: 'c', authenticatorData: 'a', signature: 's' },
    clientExtensionResults: {},
  };

  it('reads a browser assertion', () => {
    expect(readAuthenticationResponse(ASSERTION)).toEqual(ASSERTION);
  });

  it('refuses an assertion missing its signature or its extension results', () => {
    expect(readAuthenticationResponse({ id: 'x', rawId: 'x' })).toBeNull();
    expect(readAuthenticationResponse({ ...ASSERTION, clientExtensionResults: 'none' })).toBeNull();
  });
});

describe('describePasskeySignInFailure', () => {
  it('tells a refused passkey copied before the switch from a new one', () => {
    expect(describePasskeySignInFailure({ aaguid: null })).toEqual({
      'account.sign_in_failed': 'passkey',
      'account.credential_copied': true,
    });
    expect(describePasskeySignInFailure({ aaguid: 'aaguid-1' })).toEqual({
      'account.sign_in_failed': 'passkey',
      'account.credential_copied': false,
    });
  });

  it('reads a passkey nobody registered as not copied', () => {
    expect(describePasskeySignInFailure(null)).toEqual({
      'account.sign_in_failed': 'passkey',
      'account.credential_copied': false,
    });
  });
});
