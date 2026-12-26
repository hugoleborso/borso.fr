import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

const STATE_LIFETIME_MINUTES = 10;
export const SPOTIFY_STATE_TTL_MS = STATE_LIFETIME_MINUTES * 60 * 1000;

const STATE_PURPOSE = 'spotify-state';
const STATE_SEPARATOR = '.';

const spotifyStatePayloadSchema = z
  .object({
    purpose: z.literal(STATE_PURPOSE),
    memberId: z.guid(),
    expiresAt: z.number(),
    nonce: z.string().min(1),
  })
  .strict();

export type SpotifyStateVerdict =
  | { readonly ok: true; readonly memberId: string }
  | { readonly ok: false; readonly reason: 'malformed' | 'bad-signature' | 'expired' };

export interface SpotifyStateClaims {
  readonly memberId: string;
  readonly nonce: string;
  readonly nowMillis: number;
}

function signForState(payloadEncoded: string, hmacKey: Buffer): Buffer {
  return createHmac('sha256', hmacKey)
    .update(`${STATE_PURPOSE}${STATE_SEPARATOR}${payloadEncoded}`)
    .digest();
}

// @FollowsBlueprint utils-pure-module
export function buildSpotifyState(hmacKey: Buffer, claims: SpotifyStateClaims): string {
  const signedClaims = {
    purpose: STATE_PURPOSE,
    memberId: claims.memberId,
    expiresAt: claims.nowMillis + SPOTIFY_STATE_TTL_MS,
    nonce: claims.nonce,
  };
  const payloadEncoded = Buffer.from(JSON.stringify(signedClaims)).toString('base64url');
  const signature = signForState(payloadEncoded, hmacKey).toString('base64url');
  return `${payloadEncoded}${STATE_SEPARATOR}${signature}`;
}

export function verifySpotifyState(
  state: string,
  hmacKey: Buffer,
  nowMillis: number,
): SpotifyStateVerdict {
  const separatorIndex = state.indexOf(STATE_SEPARATOR);
  if (separatorIndex === -1) return { ok: false, reason: 'malformed' };
  const payloadEncoded = state.slice(0, separatorIndex);
  const providedSignature = Buffer.from(state.slice(separatorIndex + 1), 'base64url');
  const expectedSignature = signForState(payloadEncoded, hmacKey);
  const isSignatureValid =
    providedSignature.length === expectedSignature.length &&
    timingSafeEqual(providedSignature, expectedSignature);
  if (!isSignatureValid) return { ok: false, reason: 'bad-signature' };
  const claims = spotifyStatePayloadSchema.safeParse(
    parseJsonOrNull(Buffer.from(payloadEncoded, 'base64url').toString('utf8')),
  );
  if (!claims.success) return { ok: false, reason: 'malformed' };
  if (nowMillis >= claims.data.expiresAt) return { ok: false, reason: 'expired' };
  return { ok: true, memberId: claims.data.memberId };
}
