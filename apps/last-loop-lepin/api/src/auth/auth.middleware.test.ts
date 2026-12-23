import { Hono } from 'hono';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  organiserSessionCookie,
  runnerSessionCookie,
  truncateAllTables,
} from '../../../test/database-utils';
import { authSessionTable } from '@borso/shared/account-handling/account-handling-schema';
import { getDatabase } from '../database/client';
import { requireAccount, requireOrganiser, SESSION_COOKIE_NAME } from './auth.middleware';

function buildGuardedApp() {
  const app = new Hono();
  app.use('/organiser/*', requireOrganiser);
  app.use('/account/*', requireAccount);
  app.get('/organiser/secret', (context) => context.json({ ok: true }));
  app.post('/organiser/mutate', (context) => context.json({ ok: true }));
  app.get('/account/me', (context) => context.json({ ok: true }));
  return app;
}

const ALLOWED_ORIGIN = 'https://last-loop-lepin.borso.fr';

function restoreVariable(name: string, original: string | undefined): void {
  if (original === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = original;
  }
}

/**
 * @Blueprint test-middleware-integration
 * @BlueprintName Middleware Integration Test
 * @BlueprintUsage Use for a middleware, so it is exercised through a router of its own rather than through the routes of the real application.
 * @BlueprintDescription Builds a throwaway Hono app in `buildGuardedApp` that mounts only the middleware plus one read route and one write route, which lets the suite set `ALLOWED_ORIGIN` for itself and cover both the guarded and the open configuration without changing what the deployed application sees.
 */
describe('auth.middleware', () => {
  const originalOrigin = process.env.ALLOWED_ORIGIN;
  const originalBootstrap = process.env.ORGANISER_BOOTSTRAP_EMAILS;

  beforeAll(() => {
    process.env.ALLOWED_ORIGIN = ALLOWED_ORIGIN;
  });

  afterEach(() => {
    process.env.ALLOWED_ORIGIN = ALLOWED_ORIGIN;
  });

  afterAll(() => {
    restoreVariable('ALLOWED_ORIGIN', originalOrigin);
    restoreVariable('ORGANISER_BOOTSTRAP_EMAILS', originalBootstrap);
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  it('returns 401 when no cookie is present', async () => {
    const response = await buildGuardedApp().request('/organiser/secret');
    expect(response.status).toBe(401);
  });

  it('returns 401 when the cookie carries an unknown session id', async () => {
    const response = await buildGuardedApp().request('/organiser/secret', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=unknown-id` },
    });
    expect(response.status).toBe(401);
  });

  it('returns 401 and clears the cookie when the session has expired', async () => {
    const cookie = await runnerSessionCookie();
    await getDatabase()
      .update(authSessionTable)
      .set({ expiresAt: new Date(Date.now() - 60_000) });
    const response = await buildGuardedApp().request('/account/me', { headers: { cookie } });
    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toMatch(/lastloop_session=;/);
  });

  it('reads a session cookie set before the switch as signed out', async () => {
    const response = await buildGuardedApp().request('/account/me', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${'ab'.repeat(32)}` },
    });
    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toMatch(/lastloop_session=;/);
  });

  it('lets any signed-in account through requireAccount', async () => {
    const response = await buildGuardedApp().request('/account/me', {
      headers: { cookie: await runnerSessionCookie() },
    });
    expect(response.status).toBe(200);
  });

  it('refuses a signed-in account that is not an organiser with 403', async () => {
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'someone-else@example.fr';
    const response = await buildGuardedApp().request('/organiser/secret', {
      headers: { cookie: await runnerSessionCookie() },
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'organiser-required' });
  });

  it('lets an organiser GET through', async () => {
    const response = await buildGuardedApp().request('/organiser/secret', {
      headers: { cookie: await organiserSessionCookie() },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('rejects a state-changing request with no Origin header (403)', async () => {
    const response = await buildGuardedApp().request('/organiser/mutate', {
      method: 'POST',
      headers: { cookie: await organiserSessionCookie() },
    });
    expect(response.status).toBe(403);
  });

  it('rejects a state-changing request with a foreign Origin header (403)', async () => {
    const response = await buildGuardedApp().request('/organiser/mutate', {
      method: 'POST',
      headers: { cookie: await organiserSessionCookie(), origin: 'https://evil.example.com' },
    });
    expect(response.status).toBe(403);
  });

  it('lets a state-changing request through when Origin matches ALLOWED_ORIGIN', async () => {
    const response = await buildGuardedApp().request('/organiser/mutate', {
      method: 'POST',
      headers: { cookie: await organiserSessionCookie(), origin: ALLOWED_ORIGIN },
    });
    expect(response.status).toBe(200);
  });
});
