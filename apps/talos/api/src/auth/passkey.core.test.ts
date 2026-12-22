import { describe, expect, it } from 'vitest';
import {
  describePasskeySignInFailure,
  readAuthenticationResponse,
  readTransportsFromResponse,
  toRecord,
  withKnownTransports,
} from './passkey.core';

// @FollowsBlueprint test-pure-unit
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
