/**
 * @vitest-environment node
 */

import { OAuth2Client } from 'google-auth-library';
import { CertificateFormat } from 'google-auth-library/build/src/auth/oauth2client.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  makeGoogleIdToken,
  TEST_GOOGLE_CERTIFICATES,
  TEST_GOOGLE_CLIENT_ID,
} from '../../../test/fixtures';
import { fetchGoogleCertificates, verifyGoogleIdToken } from './google-identity.adapter';

const SECONDS_PER_HOUR = 3_600;
const MILLISECONDS_PER_SECOND = 1_000;

async function readTestCertificates() {
  return TEST_GOOGLE_CERTIFICATES;
}

function verify(idToken: string) {
  return verifyGoogleIdToken(idToken, TEST_GOOGLE_CLIENT_ID, readTestCertificates);
}

function secondsNow(): number {
  return Math.floor(Date.now() / MILLISECONDS_PER_SECOND);
}

// @FollowsBlueprint test-node-adapter
describe('verifyGoogleIdToken', () => {
  it('answers the Google subject, email and name of a token signed for this client', async () => {
    expect(await verify(makeGoogleIdToken())).toEqual({
      subject: '108000000000000000001',
      email: 'camille@example.fr',
      emailVerified: true,
      displayName: 'Camille Exemple',
    });
  });

  it('accepts the bare issuer Google also signs with', async () => {
    expect(await verify(makeGoogleIdToken({ iss: 'accounts.google.com' }))).not.toBeNull();
  });

  it('refuses a token issued for another client id', async () => {
    expect(
      await verify(makeGoogleIdToken({ aud: 'someone-else.apps.googleusercontent.com' })),
    ).toBeNull();
  });

  it('refuses a token from an issuer other than Google', async () => {
    expect(await verify(makeGoogleIdToken({ iss: 'https://evil.example' }))).toBeNull();
  });

  it('refuses a token that has expired', async () => {
    const twoHoursAgo = secondsNow() - 2 * SECONDS_PER_HOUR;
    expect(
      await verify(makeGoogleIdToken({ iat: twoHoursAgo, exp: twoHoursAgo + SECONDS_PER_HOUR })),
    ).toBeNull();
  });

  it('refuses a token whose signature was tampered with', async () => {
    const [header, , signature] = makeGoogleIdToken().split('.');
    const forgedClaims = makeGoogleIdToken({ sub: 'someone-else' }).split('.')[1];
    expect(await verify(`${header}.${forgedClaims}.${signature}`)).toBeNull();
  });

  it('refuses a value that is not a token at all', async () => {
    expect(await verify('not-a-token')).toBeNull();
  });

  it('reports an email Google has not verified as unverified', async () => {
    expect(await verify(makeGoogleIdToken({ email_verified: false }))).toMatchObject({
      emailVerified: false,
    });
  });

  it('refuses a token that carries no email, since organisers are recognised by email', async () => {
    expect(await verify(makeGoogleIdToken({ email: undefined }))).toBeNull();
  });

  it('names the account after its email when Google sends no name', async () => {
    expect(await verify(makeGoogleIdToken({ name: undefined }))).toMatchObject({
      displayName: 'camille@example.fr',
    });
  });
});

// @FollowsBlueprint test-node-adapter
describe('fetchGoogleCertificates', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("answers the certificates Google's client library fetched and cached", async () => {
    const certificatesSpy = vi
      .spyOn(OAuth2Client.prototype, 'getFederatedSignonCertsAsync')
      .mockResolvedValue({ certs: TEST_GOOGLE_CERTIFICATES, format: CertificateFormat.PEM });
    expect(await fetchGoogleCertificates()).toEqual(TEST_GOOGLE_CERTIFICATES);
    expect(certificatesSpy).toHaveBeenCalledOnce();
  });
});
