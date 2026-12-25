import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bootstrapSharedPassword,
  createMemberDirectly,
  extractSessionCookie,
  giveMemberCredentials,
  loginAsMember,
  TEST_HOST,
} from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { SESSION_COOKIE_NAME } from './account-handling.adapter';
import { loadAppConfig } from './auth.repository';

vi.mock('./auth.repository', { spy: true });

const GATED_READ = `${TEST_HOST}/api/instruments`;

// @FollowsBlueprint test-back-e2e
describe('the session gate (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('looks up only the session before the read of a signed-in member', async () => {
    const app = createApp();
    await bootstrapSharedPassword(app);
    await giveMemberCredentials({
      memberId: await createMemberDirectly(app, 'Tester'),
      username: 'tester',
    });
    const cookie = `${SESSION_COOKIE_NAME}=${extractSessionCookie(await loginAsMember(app)) ?? ''}`;
    vi.mocked(loadAppConfig).mockClear();

    const answer = await app.request(GATED_READ, { headers: { cookie } });

    expect(answer.status).toBe(200);
    expect(loadAppConfig).not.toHaveBeenCalled();
  });

  it.each([
    ['no cookie', {}, { error: 'session-required' }],
    [
      'a cookie of no live session',
      { cookie: `${SESSION_COOKIE_NAME}=forged` },
      { error: 'session-invalid', reason: 'unknown-session' },
    ],
  ])(
    'refuses %s once the band has a password, and says so before it has one',
    async (_, headers, refusal) => {
      const app = createApp();

      const beforeBootstrap = await app.request(GATED_READ, { headers });
      expect(beforeBootstrap.status).toBe(503);
      expect(await beforeBootstrap.json()).toEqual({ error: 'auth-not-bootstrapped' });

      await bootstrapSharedPassword(app);
      const refused = await app.request(GATED_READ, { headers });
      expect(refused.status).toBe(401);
      expect(await refused.json()).toEqual(refusal);
    },
  );
});
