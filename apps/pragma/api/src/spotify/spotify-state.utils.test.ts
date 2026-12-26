import { createHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildRealtimeTicket } from '../realtime/realtime-ticket.utils';
import { buildSpotifyState, SPOTIFY_STATE_TTL_MS, verifySpotifyState } from './spotify-state.utils';

const HMAC_KEY = randomBytes(32);
const NOW = 1_700_000_000_000;
const MEMBER_ID = '11111111-2222-3333-4444-555555555555';
const OTHER_MEMBER_ID = '66666666-7777-8888-9999-aaaaaaaaaaaa';
const CLAIMS = { memberId: MEMBER_ID, nonce: 'nonce-1', nowMillis: NOW };
const MALFORMED = { ok: false, reason: 'malformed' };
const BAD_SIGNATURE = { ok: false, reason: 'bad-signature' };

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signAsState(payloadEncoded: string): string {
  const signature = createHmac('sha256', HMAC_KEY)
    .update(`spotify-state.${payloadEncoded}`)
    .digest('base64url');
  return `${payloadEncoded}.${signature}`;
}

// @FollowsBlueprint test-pure-unit
describe('the Spotify authorization state', () => {
  it('names the member who started the authorization', () => {
    const state = buildSpotifyState(HMAC_KEY, CLAIMS);
    expect(verifySpotifyState(state, HMAC_KEY, NOW)).toStrictEqual({
      ok: true,
      memberId: MEMBER_ID,
    });
  });

  it('lives ten minutes and not one millisecond more', () => {
    const state = buildSpotifyState(HMAC_KEY, CLAIMS);
    expect(SPOTIFY_STATE_TTL_MS).toBe(600_000);
    expect(verifySpotifyState(state, HMAC_KEY, NOW + SPOTIFY_STATE_TTL_MS - 1).ok).toBe(true);
    expect(verifySpotifyState(state, HMAC_KEY, NOW + SPOTIFY_STATE_TTL_MS)).toStrictEqual({
      ok: false,
      reason: 'expired',
    });
  });

  it('differs between two authorizations of one member in the same millisecond', () => {
    expect(buildSpotifyState(HMAC_KEY, CLAIMS)).not.toBe(
      buildSpotifyState(HMAC_KEY, { ...CLAIMS, nonce: 'nonce-2' }),
    );
  });

  it('refuses a state signed with another key, renamed to another member, or cut short', () => {
    const state = buildSpotifyState(HMAC_KEY, CLAIMS);
    const [, signature] = state.split('.');
    const renamed = encode({
      purpose: 'spotify-state',
      memberId: OTHER_MEMBER_ID,
      expiresAt: NOW * 2,
      nonce: 'nonce-1',
    });
    const forgedStates = [
      buildSpotifyState(randomBytes(32), CLAIMS),
      `${renamed}.${signature ?? ''}`,
      state.slice(0, -4),
    ];
    for (const forged of forgedStates) {
      expect(verifySpotifyState(forged, HMAC_KEY, NOW)).toStrictEqual(BAD_SIGNATURE);
    }
  });

  it('refuses a realtime ticket of the same member, signed with the same key', () => {
    const ticket = buildRealtimeTicket(HMAC_KEY, MEMBER_ID, NOW);
    expect(verifySpotifyState(ticket, HMAC_KEY, NOW)).toStrictEqual(BAD_SIGNATURE);
  });

  it('refuses a text with no separator', () => {
    expect(verifySpotifyState('no-separator', HMAC_KEY, NOW)).toStrictEqual(MALFORMED);
  });

  it('refuses signed claims that are not exactly those of a state', () => {
    const claims = {
      purpose: 'spotify-state',
      memberId: MEMBER_ID,
      expiresAt: NOW + 1,
      nonce: 'nonce-1',
    };
    expect(verifySpotifyState(signAsState(encode(claims)), HMAC_KEY, NOW).ok).toBe(true);
    const payloads = [
      'not-json',
      encode({ ...claims, purpose: 'realtime-ticket' }),
      encode({ ...claims, nonce: '' }),
      encode({ ...claims, accountId: 'extra' }),
    ];
    for (const payload of payloads) {
      expect(verifySpotifyState(signAsState(payload), HMAC_KEY, NOW)).toStrictEqual(MALFORMED);
    }
  });
});
