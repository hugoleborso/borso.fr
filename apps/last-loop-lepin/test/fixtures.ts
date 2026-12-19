import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto';
import type { RaceEdition } from '../api/src/edition/edition.types';
import type { LoopPunch } from '../api/src/punch/punch.types';
import type { Runner } from '../api/src/runner/runner.types';

/**
 * @Blueprint test-fixtures-object-mother
 * @BlueprintName Test Fixture Object Mother
 * @BlueprintUsage Use for building a complete valid domain object in one call, so a test states only the field its assertion is about.
 * @BlueprintDescription Returns every field filled with a valid default and spreads `overrides` last, so a caller can change one field without restating the others and a field added to the type later fails to compile here rather than silently in every test.
 */
export function makeEdition(overrides: Partial<RaceEdition> = {}): RaceEdition {
  return {
    slug: 'lepin-2026',
    displayName: 'Last Loop Lépin 2026',
    startsAt: new Date('2026-09-19T06:00:00+02:00'),
    endsAt: new Date('2026-09-19T22:00:00+02:00'),
    sunriseAt: new Date('2026-09-19T07:15:00+02:00'),
    sunsetAt: new Date('2026-09-19T19:45:00+02:00'),
    intervalMinutes: 60,
    gpx: {
      distanceMeters: 5_800,
      elevationGainMeters: 250,
      trackJson: { points: [{ lat: 45.55, lng: 5.78 }] },
      startLatLng: { lat: 45.55, lng: 5.78 },
    },
    status: 'live',
    ...overrides,
  };
}

// @FollowsBlueprint test-fixtures-object-mother
export function makeRunner(slug: string, overrides: Partial<Runner> = {}): Runner {
  return {
    editionSlug: 'lepin-2026',
    slug,
    displayName: (slug[0]?.toUpperCase() ?? '') + slug.slice(1),
    photoKey: null,
    bib: null,
    ...overrides,
  };
}

// @FollowsBlueprint test-fixtures-object-mother
export function makePunch(
  runnerSlug: string,
  loopIndex: number,
  finishedAtIso: string,
  overrides: Partial<LoopPunch> = {},
): LoopPunch {
  return {
    id: randomUUID(),
    editionSlug: 'lepin-2026',
    runnerSlug,
    loopIndex,
    finishedAt: new Date(finishedAtIso),
    correctedAt: null,
    voidedAt: null,
    source: 'admin',
    clientLat: null,
    clientLng: null,
    clientAccuracyM: null,
    distanceFromCenterM: null,
    userAgent: null,
    ranByAccountId: null,
    ...overrides,
  };
}

export const TEST_GOOGLE_CLIENT_ID = 'last-loop-lepin-test.apps.googleusercontent.com';

const TEST_GOOGLE_KEY_ID = 'last-loop-lepin-test-key';
const RSA_MODULUS_BITS = 2_048;
const SECONDS_PER_HOUR = 3_600;
const MILLISECONDS_PER_SECOND = 1_000;

const testGoogleKeyPair = generateKeyPairSync('rsa', { modulusLength: RSA_MODULUS_BITS });

export const TEST_GOOGLE_CERTIFICATES: Readonly<Record<string, string>> = {
  [TEST_GOOGLE_KEY_ID]: testGoogleKeyPair.publicKey
    .export({ type: 'spki', format: 'pem' })
    .toString(),
};

export interface GoogleIdTokenClaims {
  readonly iss: string;
  readonly aud: string;
  readonly sub: string;
  readonly email?: string;
  readonly email_verified?: boolean;
  readonly name?: string;
  readonly iat: number;
  readonly exp: number;
}

function encodeSegment(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

// @FollowsBlueprint test-fixtures-object-mother
export function makeGoogleIdToken(overrides: Partial<GoogleIdTokenClaims> = {}): string {
  const issuedAt = Math.floor(Date.now() / MILLISECONDS_PER_SECOND);
  const claims: GoogleIdTokenClaims = {
    iss: 'https://accounts.google.com',
    aud: TEST_GOOGLE_CLIENT_ID,
    sub: '108000000000000000001',
    email: 'camille@example.fr',
    email_verified: true,
    name: 'Camille Exemple',
    iat: issuedAt,
    exp: issuedAt + SECONDS_PER_HOUR,
    ...overrides,
  };
  const signedPart = `${encodeSegment({ alg: 'RS256', typ: 'JWT', kid: TEST_GOOGLE_KEY_ID })}.${encodeSegment(claims)}`;
  const signature = createSign('RSA-SHA256').update(signedPart).sign(testGoogleKeyPair.privateKey);
  return `${signedPart}.${signature.toString('base64url')}`;
}

const GOOGLE_SIGNING_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

export const TEST_GOOGLE_SIGNING_KEYS = {
  keys: [
    {
      ...testGoogleKeyPair.publicKey.export({ format: 'jwk' }),
      kid: TEST_GOOGLE_KEY_ID,
      alg: 'RS256',
      use: 'sig',
    },
  ],
};

function readRequestUrl(input: string | URL | Request): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

// @FollowsBlueprint test-fixtures-object-mother
export async function answerWithTestGoogleSigningKeys(
  input: string | URL | Request,
): Promise<Response> {
  const url = readRequestUrl(input);
  if (url !== GOOGLE_SIGNING_KEYS_URL) throw new Error(`unexpected outbound request to ${url}`);
  return Response.json(TEST_GOOGLE_SIGNING_KEYS);
}
