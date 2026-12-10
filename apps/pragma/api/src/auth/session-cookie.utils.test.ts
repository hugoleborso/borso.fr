import { createHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildCookie,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  verifyCookie,
} from './session-cookie.utils';

const HMAC_KEY = randomBytes(32);
const NOW = 1_700_000_000_000;
const MEMBER_ID = '11111111-2222-3333-4444-555555555555';
const EPOCH = 1;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1_000;

function signPayload(payloadEncoded: string): string {
  return createHmac('sha256', HMAC_KEY).update(payloadEncoded).digest('base64url');
}

// @FollowsBlueprint test-pure-unit
describe('session-cookie.utils', () => {
  it('exposes the cookie name expected by the front-end', () => {
    expect(SESSION_COOKIE_NAME).toBe('pragma_session');
  });

  it('round-trips a freshly built cookie', () => {
    const cookie = buildCookie(HMAC_KEY, NOW, MEMBER_ID, EPOCH);
    const session = verifyCookie(cookie, HMAC_KEY, NOW);
    expect(session).toEqual({
      ok: true,
      payload: {
        memberId: MEMBER_ID,
        epoch: EPOCH,
        issuedAt: NOW,
        expiresAt: NOW + SESSION_TTL_MS,
      },
    });
  });

  it('rejects a cookie missing the separator', () => {
    const session = verifyCookie('not-signed', HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects a cookie with an empty payload', () => {
    const session = verifyCookie('.signature', HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects a cookie with an empty signature', () => {
    const session = verifyCookie('payload.', HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects a cookie signed with a different key', () => {
    const cookie = buildCookie(HMAC_KEY, NOW, MEMBER_ID, EPOCH);
    const otherKey = randomBytes(32);
    const session = verifyCookie(cookie, otherKey, NOW);
    expect(session).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects a signature whose byte length differs from the expected one', () => {
    const cookie = buildCookie(HMAC_KEY, NOW, MEMBER_ID, EPOCH);
    const [payloadEncoded] = cookie.split('.');
    const session = verifyCookie(`${payloadEncoded ?? ''}.AA`, HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects a cookie with a tampered payload', () => {
    const cookie = buildCookie(HMAC_KEY, NOW, MEMBER_ID, EPOCH);
    const [, signature] = cookie.split('.');
    const tampered = `${Buffer.from('{"issuedAt":0,"expiresAt":99999999999999}', 'utf8').toString('base64url')}.${signature ?? ''}`;
    const session = verifyCookie(tampered, HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('rejects an expired cookie', () => {
    const cookie = buildCookie(HMAC_KEY, NOW, MEMBER_ID, EPOCH);
    const session = verifyCookie(cookie, HMAC_KEY, NOW + SESSION_TTL_MS);
    expect(session).toEqual({ ok: false, reason: 'expired' });
  });

  it('keeps a member signed in for thirty days and no longer', () => {
    const cookie = buildCookie(HMAC_KEY, NOW, MEMBER_ID, EPOCH);
    expect(verifyCookie(cookie, HMAC_KEY, NOW + THIRTY_DAYS_MS - 1).ok).toBe(true);
    expect(verifyCookie(cookie, HMAC_KEY, NOW + THIRTY_DAYS_MS)).toEqual({
      ok: false,
      reason: 'expired',
    });
  });

  it('rejects a cookie whose payload is not valid JSON', () => {
    const payloadEncoded = Buffer.from('not-json-at-all', 'utf8').toString('base64url');
    const cookie = `${payloadEncoded}.${signPayload(payloadEncoded)}`;
    const session = verifyCookie(cookie, HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects a cookie whose JSON payload lacks the required fields', () => {
    const payloadEncoded = Buffer.from('{"foo":1}', 'utf8').toString('base64url');
    const cookie = `${payloadEncoded}.${signPayload(payloadEncoded)}`;
    const session = verifyCookie(cookie, HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects a cookie whose JSON payload is the JSON scalar `null`', () => {
    const payloadEncoded = Buffer.from('null', 'utf8').toString('base64url');
    const cookie = `${payloadEncoded}.${signPayload(payloadEncoded)}`;
    const session = verifyCookie(cookie, HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });

  it('rejects a cookie whose JSON payload carries non-numeric fields', () => {
    const payloadEncoded = Buffer.from('{"issuedAt":"x","expiresAt":"y"}', 'utf8').toString(
      'base64url',
    );
    const cookie = `${payloadEncoded}.${signPayload(payloadEncoded)}`;
    const session = verifyCookie(cookie, HMAC_KEY, NOW);
    expect(session).toEqual({ ok: false, reason: 'malformed' });
  });
});
