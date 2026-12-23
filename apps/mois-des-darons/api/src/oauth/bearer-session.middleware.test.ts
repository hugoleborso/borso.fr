import { Hono } from 'hono';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Browser, signUpAs } from '../../../test/account-utils';
import { signUpAdmin } from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';
import {
  askRefresh,
  askTokens,
  connectAssistant,
  ISSUER,
  obtainCode,
  readGrants,
  readTokens,
  registerAssistant,
} from '../../../test/mcp-utils';
import { getMemberId } from '../accounts/member-session.middleware';
import { getDatabase } from '../database/client';
import { authOAuthAccessTokenTable } from '../database/schema';
import { requireBearer } from './bearer-session.middleware';

const guarded = new Hono().get('/', requireBearer, (context) => context.text(getMemberId(context)));

async function callWith(authorization?: string): Promise<Response> {
  return await guarded.request('/', {
    headers: authorization === undefined ? {} : { authorization },
  });
}

async function readCaller(accessToken: string): Promise<string | null> {
  const response = await callWith(`Bearer ${accessToken}`);
  return response.ok ? await response.text() : null;
}

async function disconnectEach(browser: Browser): Promise<void> {
  for (const grant of await readGrants(browser)) {
    await browser.request('DELETE', `/api/assistant-grants/${grant.id}`);
  }
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('the bearer an assistant sends', () => {
  it('stands for the member who allowed the assistant', async () => {
    const papa = await signUpAs('Papa Poule');
    const tonton = await signUpAs('Tonton Bricole');
    const ofPapa = await connectAssistant(papa.browser);
    const ofTonton = await connectAssistant(tonton.browser);
    expect(await readCaller(ofPapa.accessToken)).toBe(papa.member.id);
    expect(await readCaller(ofTonton.accessToken)).toBe(tonton.member.id);
  });

  it('is refused with the address where to ask for one when it is missing, unknown or a refresh token', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { refreshToken } = await connectAssistant(browser);
    for (const authorization of [undefined, 'Bearer unknown', `Bearer ${refreshToken}`]) {
      const response = await callWith(authorization);
      expect(response.status).toBe(401);
      expect(response.headers.get('www-authenticate')).toBe(
        `Bearer resource_metadata="${ISSUER}/.well-known/oauth-protected-resource/mcp"`,
      );
      expect(await response.json()).toEqual({ error: 'invalid_token' });
    }
  });

  it.each([
    ['revoked', { revoked: new Date() }],
    ['expired', { expiresAt: new Date(0) }],
  ])('is refused once %s', async (_label, change) => {
    const { browser } = await signUpAs('Papa Poule');
    const { accessToken } = await connectAssistant(browser);
    await getDatabase().update(authOAuthAccessTokenTable).set(change);
    expect(await readCaller(accessToken)).toBeNull();
  });

  it('ends at the next call after the member disconnects the assistant', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { accessToken } = await connectAssistant(browser);
    await disconnectEach(browser);
    expect(await readCaller(accessToken)).toBeNull();
  });

  it('opens nothing when its code was given before the disconnection and spent after', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { clientId } = await connectAssistant(browser);
    const code = await obtainCode(browser, clientId);
    await disconnectEach(browser);
    const late = await readTokens(clientId, await askTokens(clientId, code));
    expect(await readCaller(late.accessToken)).toBeNull();
    expect(await readGrants(browser)).toEqual([]);
  });

  it('ends with every other access when an admin gives the member a new password', async () => {
    const admin = await signUpAdmin('Mamie Gâteau');
    const { browser, member } = await signUpAs('Papa Poule');
    const ofAdmin = await connectAssistant(admin.browser);
    const { clientId, accessToken, refreshToken } = await connectAssistant(browser);
    const pendingClientId = await registerAssistant();
    const pendingCode = await obtainCode(browser, pendingClientId);

    const answer = await admin.browser.request('POST', `/api/members/${member.id}/password`);
    expect(answer.status).toBe(200);
    expect(await readCaller(accessToken)).toBeNull();
    expect((await askRefresh(clientId, refreshToken)).status).toBe(400);
    expect((await askTokens(pendingClientId, pendingCode)).status).toBe(400);
    expect(await readCaller(ofAdmin.accessToken)).toBe(admin.member.id);
  });
});
