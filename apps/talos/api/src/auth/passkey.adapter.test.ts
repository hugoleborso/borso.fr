import { beforeEach, describe, expect, it, vi } from 'vitest';

const generateAuthenticationOptions = vi.fn();
const verifyAuthenticationResponse = vi.fn();

vi.mock('@simplewebauthn/server', () => ({
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
}));

const { buildAuthenticationOptions, checkAuthentication } = await import('./passkey.adapter');

const RELYING_PARTY = {
  id: 'talos.borso.fr',
  name: 'Talos',
  origins: ['https://talos.borso.fr'],
};
const CHALLENGE = 'un-defi';
const BROWSER_RESPONSE = {
  id: 'credential-1',
  rawId: 'credential-1',
  response: {},
  type: 'public-key',
};
const SIGN_IN_POLICY = { userVerification: 'preferred', requireUserVerification: false } as const;
const CONSENT_POLICY = { userVerification: 'required', requireUserVerification: true } as const;
const STORED_PASSKEY = {
  credentialID: 'credential-1',
  publicKey: Buffer.from([1, 2, 3]).toString('base64'),
  counter: 4,
  transports: 'internal,pigeon',
};

// @FollowsBlueprint test-node-adapter
describe('passkey.adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('asks for authentication options bound to the relying party', async () => {
    generateAuthenticationOptions.mockResolvedValue({ challenge: CHALLENGE });
    expect(await buildAuthenticationOptions(RELYING_PARTY, SIGN_IN_POLICY)).toEqual({
      challenge: CHALLENGE,
    });
    expect(generateAuthenticationOptions).toHaveBeenCalledWith({
      rpID: 'talos.borso.fr',
      userVerification: 'preferred',
    });
  });

  it('asks the authenticator to verify the owner when the policy requires it', async () => {
    generateAuthenticationOptions.mockResolvedValue({ challenge: CHALLENGE });
    await buildAuthenticationOptions(RELYING_PARTY, CONSENT_POLICY);
    expect(generateAuthenticationOptions).toHaveBeenCalledWith({
      rpID: 'talos.borso.fr',
      userVerification: 'required',
    });
  });

  it('refuses a payload that is not a browser response without calling the library', async () => {
    expect(
      await checkAuthentication({
        relyingParty: RELYING_PARTY,
        response: null,
        challenge: CHALLENGE,
        passkey: STORED_PASSKEY,
        policy: SIGN_IN_POLICY,
      }),
    ).toBeNull();
    expect(verifyAuthenticationResponse).not.toHaveBeenCalled();
  });

  it('checks an assertion against the stored base64 key and returns the new counter', async () => {
    verifyAuthenticationResponse.mockResolvedValue({
      verified: true,
      authenticationInfo: { newCounter: 7 },
    });
    expect(
      await checkAuthentication({
        relyingParty: RELYING_PARTY,
        response: BROWSER_RESPONSE,
        challenge: CHALLENGE,
        passkey: STORED_PASSKEY,
        policy: SIGN_IN_POLICY,
      }),
    ).toEqual({ counter: 7 });
    expect(verifyAuthenticationResponse).toHaveBeenCalledWith({
      response: BROWSER_RESPONSE,
      expectedChallenge: CHALLENGE,
      expectedOrigin: ['https://talos.borso.fr'],
      expectedRPID: 'talos.borso.fr',
      requireUserVerification: false,
      credential: {
        id: 'credential-1',
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 4,
        transports: ['internal'],
      },
    });
  });

  it('requires user verification on the assertion when the policy does', async () => {
    verifyAuthenticationResponse.mockResolvedValue({
      verified: true,
      authenticationInfo: { newCounter: 8 },
    });
    await checkAuthentication({
      relyingParty: RELYING_PARTY,
      response: BROWSER_RESPONSE,
      challenge: CHALLENGE,
      passkey: STORED_PASSKEY,
      policy: CONSENT_POLICY,
    });
    expect(verifyAuthenticationResponse).toHaveBeenCalledWith(
      expect.objectContaining({ requireUserVerification: true }),
    );
  });

  it('answers null for an assertion the library does not verify, counter or not', async () => {
    verifyAuthenticationResponse.mockResolvedValue({
      verified: false,
      authenticationInfo: { newCounter: 9 },
    });
    expect(
      await checkAuthentication({
        relyingParty: RELYING_PARTY,
        response: BROWSER_RESPONSE,
        challenge: CHALLENGE,
        passkey: STORED_PASSKEY,
        policy: SIGN_IN_POLICY,
      }),
    ).toBeNull();
  });

  it('answers null rather than throwing when the library rejects an assertion', async () => {
    verifyAuthenticationResponse.mockRejectedValue(new Error('signature invalide'));
    expect(
      await checkAuthentication({
        relyingParty: RELYING_PARTY,
        response: BROWSER_RESPONSE,
        challenge: CHALLENGE,
        passkey: STORED_PASSKEY,
        policy: SIGN_IN_POLICY,
      }),
    ).toBeNull();
  });
});
