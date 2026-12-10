import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  readStoredLoginAttempts,
  seedAdminCredentials,
  TEST_ADMIN_PIN,
  truncateAllTables,
} from '../../../test/database-utils';
import { createApp } from '../app';
import { findValidSession } from './auth.repository';

const loginResponseSchema = z.object({ expiresAt: z.string() });
const errorResponseSchema = z.object({ error: z.string(), reason: z.string() });

const ALLOWED_ORIGIN = 'https://last-loop-lepin.borso.fr';

function readCookieValue(setCookie: string | null, name: string): string | null {
  if (setCookie === null) return null;
  const cookie = setCookie.split(',').find((part) => part.trim().startsWith(`${name}=`));
  if (cookie === undefined) return null;
  const valuePart = cookie.split(';')[0]?.split('=')[1];
  return valuePart ?? null;
}

async function login(
  pin: string,
  ipAddress = '127.0.0.1',
  extraHeaders: Record<string, string> = {},
) {
  return createApp().request(
    '/api/admin/auth/login',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...extraHeaders },
      body: JSON.stringify({ pin }),
    },
    { event: { requestContext: { http: { sourceIp: ipAddress } } } },
  );
}

function restoreAllowedOriginForTheSuitesThatFollow(original: string | undefined): void {
  if (original === undefined) {
    delete process.env.ALLOWED_ORIGIN;
  } else {
    process.env.ALLOWED_ORIGIN = original;
  }
}

// @FollowsBlueprint test-back-e2e
describe('admin auth controller', () => {
  const originalOrigin = process.env.ALLOWED_ORIGIN;

  beforeAll(() => {
    process.env.ALLOWED_ORIGIN = ALLOWED_ORIGIN;
  });

  afterEach(() => {
    process.env.ALLOWED_ORIGIN = ALLOWED_ORIGIN;
  });

  afterAll(() => {
    restoreAllowedOriginForTheSuitesThatFollow(originalOrigin);
  });

  beforeEach(async () => {
    await truncateAllTables();
    await seedAdminCredentials();
  });

  it('returns 200 and sets the lastloop_admin cookie with SameSite=Lax on a correct PIN', async () => {
    const response = await login(TEST_ADMIN_PIN);
    expect(response.status).toBe(200);
    const body = loginResponseSchema.parse(await response.json());
    expect(body.expiresAt).toBeTruthy();
    const setCookie = response.headers.get('set-cookie');
    expect(setCookie).toMatch(/lastloop_admin=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  it('persists the session in the DB so verifySession can find it', async () => {
    const response = await login(TEST_ADMIN_PIN);
    const sessionId = readCookieValue(response.headers.get('set-cookie'), 'lastloop_admin');
    expect(sessionId).not.toBeNull();
    if (sessionId === null) throw new Error('session cookie missing');
    const session = await findValidSession(sessionId, new Date());
    expect(session?.id).toBe(sessionId);
  });

  it('returns 401 on an incorrect PIN', async () => {
    const response = await login('totallywrong');
    expect(response.status).toBe(401);
    const body = errorResponseSchema.parse(await response.json());
    expect(body.reason).toBe('invalid-pin');
  });

  it('returns 429 once the rate-limit window is full', async () => {
    const ipAddress = '198.51.100.42';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const intermediate = await login('totallywrong', ipAddress);
      expect(intermediate.status).toBe(401);
    }
    const blocked = await login('totallywrong', ipAddress);
    expect(blocked.status).toBe(429);
    const body = errorResponseSchema.parse(await blocked.json());
    expect(body.reason).toBe('rate-limited');
  });

  it('keeps the limit when every attempt forges a fresh X-Forwarded-For', async () => {
    const ipAddress = '198.51.100.44';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await login('totallywrong', ipAddress, { 'x-forwarded-for': `10.0.0.${attempt}` });
    }
    const blocked = await login('totallywrong', ipAddress, { 'x-forwarded-for': '10.0.0.99' });
    expect(blocked.status).toBe(429);
  });

  it('counts concurrent attempts one by one rather than once', async () => {
    const ipAddress = '198.51.100.45';
    const statuses = await Promise.all(
      Array.from({ length: 8 }, async () => (await login('totallywrong', ipAddress)).status),
    );
    expect(statuses.filter((status) => status === 429).length).toBe(3);
    expect(await readStoredLoginAttempts(ipAddress)).toBe(8);
  });

  it('resets the rate-limit window after a successful login', async () => {
    const ipAddress = '198.51.100.43';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await login('totallywrong', ipAddress);
    }
    const success = await login(TEST_ADMIN_PIN, ipAddress);
    expect(success.status).toBe(200);
    const nextAttempt = await login('totallywrong', ipAddress);
    expect(nextAttempt.status).toBe(401);
  });

  it('POST /logout deletes the session and clears the cookie', async () => {
    const loginResponse = await login(TEST_ADMIN_PIN);
    const sessionId = readCookieValue(loginResponse.headers.get('set-cookie'), 'lastloop_admin');
    expect(sessionId).not.toBeNull();
    if (sessionId === null) throw new Error('session cookie missing');

    const logoutResponse = await createApp().request('/api/admin/auth/logout', {
      method: 'POST',
      headers: {
        cookie: `lastloop_admin=${sessionId}`,
        origin: ALLOWED_ORIGIN,
      },
    });
    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.headers.get('set-cookie')).toMatch(/lastloop_admin=;/);
    expect(await findValidSession(sessionId, new Date())).toBeNull();
  });
});
