import { Hono } from 'hono';
import { beforeEach, describe, expect, it } from 'vitest';
import { FIRST_ADMIN_PSEUDO, giveAdminRight, signUpAs } from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { selectErrorResponse } from '../helpers/errors/error-response.core';
import { requireAdmin } from './admin.middleware';

function buildGuardedApp() {
  return new Hono()
    .onError((failure, context) => {
      const answer = selectErrorResponse(failure);
      return context.json(answer.body, answer.status);
    })
    .use('*', requireAdmin)
    .get('/secret', (context) => context.json({ ok: true }));
}

async function askSecret(cookie?: string): Promise<Response> {
  return await buildGuardedApp().request('/secret', {
    headers: cookie === undefined ? {} : { cookie },
  });
}

// @FollowsBlueprint test-middleware-integration
describe('requireAdmin', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('answers 401 to a visitor with no session', async () => {
    const response = await askSecret();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'session-required' });
  });

  it('answers 403 to a member who is not an admin', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const response = await askSecret(browser.cookieHeader());
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'admin-required' });
  });

  it('lets the first admin through', async () => {
    const { browser } = await signUpAs(FIRST_ADMIN_PSEUDO);
    expect((await askSecret(browser.cookieHeader())).status).toBe(200);
  });

  it('reads the right again at each request, so it holds and ends at once', async () => {
    const { browser, member } = await signUpAs('Papa Poule');
    await giveAdminRight(member.id, true);
    expect((await askSecret(browser.cookieHeader())).status).toBe(200);
    await giveAdminRight(member.id, false);
    expect((await askSecret(browser.cookieHeader())).status).toBe(403);
  });
});
