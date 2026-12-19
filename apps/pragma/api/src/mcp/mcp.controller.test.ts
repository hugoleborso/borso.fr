import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  type AuthenticatedApp,
  bootstrapSharedPassword,
  createMemberDirectly,
  extractSessionCookie,
  giveMemberCredentials,
  jsonRequest,
  loginAsMember,
  readJson,
  recoverPassword,
  SESSION_COOKIE_NAME,
} from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import {
  type AssistantHarness,
  buildAssistantHarness,
  callTool,
  connectAssistant,
  MCP_TEST_CONSENT_ORIGIN,
  MCP_TEST_ISSUER,
  openMcpClient,
  postToMcp,
  useOAuthOrigins,
} from '../../../test/mcp-utils';
import { authOAuthConsentTable } from '@borso/shared/account-handling/account-handling-schema';
import { assistantGrantUseTable } from '../oauth/oauth.schema';

const ASSISTANT_USERNAME = 'assistant-owner';
const ONE_HOUR_MS = 3_600_000;
const FOUR_MINUTES_MS = 240_000;
const ONE_MINUTE_MS = 60_000;
const FIVE_MINUTES_MS = 300_000;
const EXPECTED_CHALLENGE = `Bearer resource_metadata="${MCP_TEST_ISSUER}/.well-known/oauth-protected-resource/mcp"`;
const SERVED_TOOLS = [
  'find_sessions',
  'save_session',
  'get_session',
  'list_setlists',
  'get_setlist',
  'save_setlist',
  'link_setlist',
  'add_setlist_entries',
  'update_setlist_entry',
  'remove_setlist_entries',
  'save_setlist_break',
  'reorder_setlist',
  'find_songs',
  'get_song',
  'search_deezer',
  'save_song',
  'set_song_mastery',
  'list_takes',
  'get_take',
  'request_take_upload',
  'create_take',
  'list_members',
  'set_member_instruments',
  'list_instruments',
  'list_bars',
  'search_bar_places',
  'get_bar',
  'save_bar',
  'list_improvements',
  'save_improvement',
  'list_tasks',
  'save_task',
  'save_gear_item',
  'list_free_slots',
  'get_me',
  'update_me',
  'delete',
];
const INITIALIZE_MESSAGE = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'curl', version: '1' },
  },
};

const errorSchema = z.object({ error: z.string() });
const grantsSchema = z.object({ grants: z.array(z.object({ id: z.guid() })) });
const songsSchema = z.object({ songs: z.array(z.object({ title: z.string() })) });

async function signInOwner(harness: AssistantHarness): Promise<AuthenticatedApp> {
  await bootstrapSharedPassword(harness.app);
  const memberId = await createMemberDirectly(harness.app, 'Hugo');
  await giveMemberCredentials({ memberId, username: ASSISTANT_USERNAME });
  const cookie = extractSessionCookie(await loginAsMember(harness.app, ASSISTANT_USERNAME));
  if (cookie === null) throw new Error('signing in did not return a session cookie');
  return { app: harness.app, memberId, cookieHeader: `${SESSION_COOKIE_NAME}=${cookie}` };
}

async function readLastUsedAt(memberId: string): Promise<Date | null> {
  const rows = await testDatabase()
    .select({ lastUsedAt: assistantGrantUseTable.lastUsedAt })
    .from(assistantGrantUseTable)
    .innerJoin(
      authOAuthConsentTable,
      eq(authOAuthConsentTable.id, assistantGrantUseTable.consentId),
    )
    .where(eq(authOAuthConsentTable.userId, memberId));
  return rows[0]?.lastUsedAt ?? null;
}

/**
 * @FollowsBlueprint test-back-e2e
 */
describe('mcp controller (back-e2e)', () => {
  useOAuthOrigins();

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('answers 401 with the protected resource metadata address to a call without a valid token', async () => {
    const { app } = buildAssistantHarness();

    const anonymous = await postToMcp(app, INITIALIZE_MESSAGE);
    const unknownToken = await postToMcp(app, INITIALIZE_MESSAGE, 'Bearer not-a-real-token');
    const otherScheme = await postToMcp(app, INITIALIZE_MESSAGE, 'Basic dXNlcjpwYXNz');

    for (const refused of [anonymous, unknownToken, otherScheme]) {
      expect(refused.status).toBe(401);
      expect(refused.headers.get('www-authenticate')).toBe(EXPECTED_CHALLENGE);
      expect(await readJson(refused, errorSchema)).toEqual({ error: 'invalid_token' });
    }
  });

  it('refuses GET and DELETE, since the server keeps no stream and no session', async () => {
    const { app } = buildAssistantHarness();

    const opened = await app.request('http://localhost/mcp', { method: 'GET' });
    const closed = await app.request('http://localhost/mcp', { method: 'DELETE' });

    expect(opened.status).toBe(405);
    expect(closed.status).toBe(405);
    expect(opened.headers.get('allow')).toBe('POST');
  });

  it('lists every served tool, advertises tools only, and serves two clients at once with no session', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);
    const sessionHeaders: (string | null)[] = [];
    const observe = (response: Response) => {
      sessionHeaders.push(response.headers.get('mcp-session-id'));
    };

    const [first, second] = await Promise.all([
      openMcpClient(harness.app, tokens.accessToken, observe),
      openMcpClient(harness.app, tokens.accessToken, observe),
    ]);
    const { tools } = await first.listTools();
    const [created, listed] = await Promise.all([
      callTool(first, 'save_song', { title: 'Creep', status: 'idea' }),
      callTool(second, 'find_songs'),
    ]);

    expect(tools.map((tool) => tool.name)).toEqual(SERVED_TOOLS);
    expect(Object.keys(first.getServerCapabilities() ?? {})).toEqual(['tools']);
    expect(created.isError).toBe(false);
    expect(listed.isError).toBe(false);
    expect(songsSchema.parse((await callTool(second, 'find_songs')).body).songs).toEqual([
      expect.objectContaining({ title: 'Creep' }),
    ]);
    expect(sessionHeaders.length).toBeGreaterThan(0);
    expect(sessionHeaders.every((header) => header === null)).toBe(true);
  });

  it('tells the assistant to confirm with the user before it deletes anything', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);
    const client = await openMcpClient(harness.app, tokens.accessToken);

    const { tools } = await client.listTools();

    const deletion = tools.find((tool) => tool.name === 'delete');
    expect(deletion?.description).toContain('confirm with the user first');
  });

  it('names itself pragma and advertises the logo served by the site origin on initialize', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);

    const client = await openMcpClient(harness.app, tokens.accessToken);

    expect(client.getServerVersion()).toEqual({
      name: 'pragma',
      title: 'pragma',
      version: '1.0.0',
      websiteUrl: `${MCP_TEST_CONSENT_ORIGIN}/`,
      icons: [
        {
          src: `${MCP_TEST_CONSENT_ORIGIN}/icons/icon-192.png`,
          mimeType: 'image/png',
          sizes: ['192x192'],
        },
        {
          src: `${MCP_TEST_CONSENT_ORIGIN}/icons/icon-512.png`,
          mimeType: 'image/png',
          sizes: ['512x512'],
        },
      ],
    });
  });

  it('answers an argument the schema refuses with an error naming the field, never a 500', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);
    const client = await openMcpClient(harness.app, tokens.accessToken);

    const refusal = await callTool(client, 'save_song', { title: 'Creep', status: 'finished' });
    const unknownTool = await callTool(client, 'add_song', { title: 'Creep' });

    expect(refusal.isError).toBe(true);
    expect(String(refusal.body)).toContain('status');
    expect(unknownTool.isError).toBe(true);
    expect(String(unknownTool.body)).toContain('add_song');
  });

  it('stops answering once the member revokes the grant on the Account page', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);
    const { grants } = await readJson(
      await jsonRequest(harness.app, '/api/assistant-grants', { cookieHeader: owner.cookieHeader }),
      grantsSchema,
    );

    await jsonRequest(harness.app, `/api/assistant-grants/${grants[0]?.id ?? ''}`, {
      method: 'DELETE',
      cookieHeader: owner.cookieHeader,
    });
    const afterRevoke = await postToMcp(
      harness.app,
      INITIALIZE_MESSAGE,
      `Bearer ${tokens.accessToken}`,
    );

    expect(afterRevoke.status).toBe(401);
  });

  it('stops answering once the member resets their password', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);

    const recovery = await recoverPassword(harness.app, {
      username: ASSISTANT_USERNAME,
      newPassword: 'another-correct-horse',
    });
    const afterReset = await postToMcp(
      harness.app,
      INITIALIZE_MESSAGE,
      `Bearer ${tokens.accessToken}`,
    );

    expect(recovery.status).toBe(200);
    expect(afterReset.status).toBe(401);
  });

  it('stops answering once the access token is an hour old', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);

    harness.clock.now = new Date(Date.now() + ONE_HOUR_MS - ONE_MINUTE_MS);
    const stillLive = await postToMcp(
      harness.app,
      INITIALIZE_MESSAGE,
      `Bearer ${tokens.accessToken}`,
    );
    harness.clock.now = new Date(Date.now() + ONE_HOUR_MS);
    const expired = await postToMcp(
      harness.app,
      INITIALIZE_MESSAGE,
      `Bearer ${tokens.accessToken}`,
    );

    expect(stillLive.status).toBe(200);
    expect(expired.status).toBe(401);
  });

  it('writes the member the bearer token belongs to on the event of an assistant call', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    write.mockClear();

    await postToMcp(harness.app, INITIALIZE_MESSAGE, `Bearer ${tokens.accessToken}`);

    const writtenEvents = write.mock.calls.map(([line]) => {
      const writtenEvent: unknown = JSON.parse(String(line));
      return writtenEvent;
    });
    expect(writtenEvents).toStrictEqual([
      expect.objectContaining({
        'event.kind': 'http',
        'http.route': '/mcp',
        'member.id': owner.memberId,
      }),
    ]);
  });

  it('records the last use of a grant at most once every five minutes', async () => {
    const harness = buildAssistantHarness();
    const owner = await signInOwner(harness);
    const tokens = await connectAssistant(harness.app, owner);
    const firstUse = harness.clock.now;
    const authorization = `Bearer ${tokens.accessToken}`;

    await postToMcp(harness.app, INITIALIZE_MESSAGE, authorization);
    const afterFirstUse = await readLastUsedAt(owner.memberId);
    harness.clock.now = new Date(firstUse.getTime() + FOUR_MINUTES_MS);
    await postToMcp(harness.app, INITIALIZE_MESSAGE, authorization);
    const withinInterval = await readLastUsedAt(owner.memberId);
    harness.clock.now = new Date(firstUse.getTime() + FIVE_MINUTES_MS);
    await postToMcp(harness.app, INITIALIZE_MESSAGE, authorization);
    const afterInterval = await readLastUsedAt(owner.memberId);

    expect(afterFirstUse).toEqual(firstUse);
    expect(withinInterval).toEqual(firstUse);
    expect(afterInterval).toEqual(harness.clock.now);
  });
});
