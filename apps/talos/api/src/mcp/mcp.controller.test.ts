import { authOAuthRefreshTokenTable } from '@borso/shared/account-handling/account-handling-schema';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  buildAssistantHarness,
  callTool,
  connectAssistant,
  openMcpClient,
  postForm,
  postToMcp,
  readJson,
  TEST_ISSUER,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { requestJson, signIn } from '../../../test/app-utils';
import { getDatabase } from '../database/client';
import { memoryStateTable } from '../memory/memory-records.schema';

const ONE_HOUR_MS = 3_600_000;
const ONE_MINUTE_MS = 60_000;
const ONE_DAY_MS = 86_400_000;
const EXPECTED_CHALLENGE = `Bearer resource_metadata="${TEST_ISSUER}/.well-known/oauth-protected-resource/mcp"`;
const INITIALIZE_MESSAGE = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'probe', version: '1.0.0' },
  },
};
const EIGHTEEN_TOOLS = [
  'activate_talos',
  'get_startup_context',
  'read_page',
  'search_memory',
  'query_memory_sql',
  'read_document',
  'read_state',
  'list_skills',
  'get_skill',
  'list_frictions',
  'write_changes',
  'add_friction',
  'add_todo',
  'complete_todo',
  'add_journal_entry',
  'create_draft',
  'start_claude_code_session',
  'get_claude_code_session',
];
const READ_ONLY = { readOnlyHint: true };
const ADDITIVE = { readOnlyHint: false, destructiveHint: false };
const DESTRUCTIVE = { readOnlyHint: false, destructiveHint: true };

const errorSchema = z.object({ error: z.string() });

const grantsSchema = z.object({
  items: z.array(z.object({ createdAt: z.string(), lastUsedAt: z.string().nullable() })),
});

async function readLastUsedAt(app: Parameters<typeof postToMcp>[0]): Promise<string | null> {
  const response = await requestJson(app, '/api/oauth/grants', { cookie: await signIn() });
  return (await readJson(response, grantsSchema)).items[0]?.lastUsedAt ?? null;
}

// @FollowsBlueprint test-back-e2e
describe('mcp controller (back-e2e)', () => {
  useAssistantEnvironment();

  it('answers 401 with the protected resource metadata address to a call without a valid token', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);

    const anonymous = await postToMcp(harness.app, INITIALIZE_MESSAGE);
    const unknownToken = await postToMcp(harness.app, INITIALIZE_MESSAGE, 'Bearer not-a-token');
    const otherScheme = await postToMcp(harness.app, INITIALIZE_MESSAGE, 'Basic dXNlcjpwYXNz');
    harness.clock.now = new Date(Date.now() + ONE_HOUR_MS + ONE_MINUTE_MS);
    const expired = await postToMcp(
      harness.app,
      INITIALIZE_MESSAGE,
      `Bearer ${tokens.accessToken}`,
    );

    for (const refused of [anonymous, unknownToken, otherScheme, expired]) {
      expect(refused.status).toBe(401);
      expect(refused.headers.get('www-authenticate')).toBe(EXPECTED_CHALLENGE);
      expect(await readJson(refused, errorSchema)).toEqual({ error: 'invalid_token' });
    }
  });

  it('introduces itself as Talos with its site and its logo', async () => {
    const harness = buildAssistantHarness();
    const client = await openMcpClient(
      harness.app,
      (await connectAssistant(harness.app)).accessToken,
    );

    expect(client.getServerVersion()).toEqual({
      name: 'talos',
      title: 'Talos',
      version: '1.0.0',
      websiteUrl: TEST_ISSUER,
      icons: [
        { src: `${TEST_ISSUER}/icons/icon-512.png`, mimeType: 'image/png', sizes: ['512x512'] },
        { src: `${TEST_ISSUER}/icons/icon-192.png`, mimeType: 'image/png', sizes: ['192x192'] },
      ],
    });
  });

  it('answers 405 to GET and DELETE, since the server keeps no stream and no session', async () => {
    const { app } = buildAssistantHarness();

    const opened = await app.request('http://localhost/mcp', { method: 'GET' });
    const closed = await app.request('http://localhost/mcp', { method: 'DELETE' });

    expect(opened.status).toBe(405);
    expect(closed.status).toBe(405);
    expect(opened.headers.get('allow')).toBe('POST');
  });

  it('lists exactly the eighteen tools, the activation first', async () => {
    const harness = buildAssistantHarness();
    const client = await openMcpClient(
      harness.app,
      (await connectAssistant(harness.app)).accessToken,
    );

    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual(EIGHTEEN_TOOLS);
    expect(Object.keys(client.getServerCapabilities() ?? {})).toEqual(['tools']);
  });

  it('advertises the annotations of every tool', async () => {
    const harness = buildAssistantHarness();
    const client = await openMcpClient(
      harness.app,
      (await connectAssistant(harness.app)).accessToken,
    );

    const { tools } = await client.listTools();

    expect(Object.fromEntries(tools.map((tool) => [tool.name, tool.annotations]))).toEqual({
      activate_talos: READ_ONLY,
      get_startup_context: READ_ONLY,
      read_page: READ_ONLY,
      search_memory: READ_ONLY,
      query_memory_sql: READ_ONLY,
      read_document: READ_ONLY,
      read_state: READ_ONLY,
      list_skills: READ_ONLY,
      get_skill: READ_ONLY,
      list_frictions: READ_ONLY,
      write_changes: ADDITIVE,
      add_friction: ADDITIVE,
      add_todo: ADDITIVE,
      complete_todo: ADDITIVE,
      add_journal_entry: ADDITIVE,
      create_draft: ADDITIVE,
      start_claude_code_session: DESTRUCTIVE,
      get_claude_code_session: READ_ONLY,
    });
  });

  it('shows the last refresh of the grant as its last use', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const client = await openMcpClient(harness.app, tokens.accessToken);
    await client.listTools();
    expect(await readLastUsedAt(harness.app)).toBeNull();
    await getDatabase()
      .update(authOAuthRefreshTokenTable)
      .set({ authTime: new Date(Date.now() - ONE_DAY_MS) });

    const refreshed = await postForm(harness.app, '/oauth/token', {
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
      client_id: tokens.clientId,
    });

    expect(refreshed.status).toBe(200);
    expect(await readLastUsedAt(harness.app)).toEqual(expect.any(String));
  });

  it('answers a refusal as a tool error carrying its code', async () => {
    const harness = buildAssistantHarness();
    const client = await openMcpClient(
      harness.app,
      (await connectAssistant(harness.app)).accessToken,
    );

    expect(await callTool(client, 'read_document', { slug: 'absent' })).toEqual({
      isError: true,
      body: { error: 'memory-not-found', message: 'document inconnu : absent' },
    });
    expect(harness.reportFailure).not.toHaveBeenCalled();
  });

  it('reports an unexpected failure and answers internal-error', async () => {
    const harness = buildAssistantHarness();
    const client = await openMcpClient(
      harness.app,
      (await connectAssistant(harness.app)).accessToken,
    );
    await getDatabase()
      .insert(memoryStateTable)
      .values({ key: 'broken', value: 'not json', updatedAt: harness.clock.now });

    const reply = await callTool(client, 'read_state', { key: 'broken' });

    expect(reply).toEqual({ isError: true, body: { error: 'internal-error' } });
    expect(harness.reportFailure).toHaveBeenCalledExactlyOnceWith(expect.any(SyntaxError));
  });
});
