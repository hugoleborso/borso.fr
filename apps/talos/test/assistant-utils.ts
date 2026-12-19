import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Hono } from 'hono';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../api/src/app';
import {
  DEFAULT_CLIENT_ADDRESS,
  lambdaEnvironmentFrom,
  readCookieHeader,
  requestJson,
  TEST_HOST,
  TEST_SECRETS,
  useTestSecrets,
} from './app-utils';
import { truncateAllTables } from './database-utils';
import {
  type AssertionOptions,
  createSoftwareAuthenticator,
  type SoftwareAuthenticator,
} from './software-authenticator';

export const TEST_ISSUER = 'https://talos.borso.fr';
export const PASSKEY_ORIGIN = 'http://localhost:5180';
export const ASSISTANT_CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
export const RFC_7636_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
export const RFC_7636_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const MCP_URL = `${TEST_HOST}/mcp`;
const RELYING_PARTY_ID = 'localhost';
const ASSISTANT_VARIABLES = { OAUTH_ISSUER: TEST_ISSUER, TALOS_RP_ID: RELYING_PARTY_ID };

const registeredClientSchema = z.object({ client_id: z.string() });
const challengeSchema = z.object({ challenge: z.string() });
const consentOptionsSchema = z.object({
  clientName: z.string(),
  options: challengeSchema.loose(),
  refusalRedirect: z.string(),
});
const redirectToSchema = z.object({ redirectTo: z.url() });
const tokenSchema = z.object({ access_token: z.string(), refresh_token: z.string() });
const textContentSchema = z.array(z.object({ type: z.literal('text'), text: z.string() }));

export type AuthorizationParameters = Readonly<Record<string, string>>;

export interface AssistantHarness {
  readonly app: Hono;
  readonly clock: { now: Date };
  readonly reportFailure: ReturnType<typeof vi.fn<(error: unknown) => Promise<void>>>;
}

export interface AssistantTokens {
  readonly clientId: string;
  readonly accessToken: string;
  readonly refreshToken: string;
}

export interface ToolReply {
  readonly isError: boolean;
  readonly body: unknown;
}

// @FollowsBlueprint test-fixtures-object-mother
export function useAssistantEnvironment(): void {
  beforeAll(() => {
    for (const [name, value] of Object.entries(ASSISTANT_VARIABLES)) vi.stubEnv(name, value);
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });
  beforeEach(async () => {
    await truncateAllTables();
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
}

export function buildAssistantHarness(now = new Date()): AssistantHarness {
  useTestSecrets();
  const clock = { now };
  const reportFailure = vi.fn<(error: unknown) => Promise<void>>(async () => {
    await Promise.resolve();
  });
  const readClock = () => clock.now;
  const app = createApp({
    oauth: { clock: readClock, reportFailure },
    mcp: { clock: readClock, reportFailure },
  });
  return { app, clock, reportFailure };
}

export async function readJson<Schema extends z.ZodType>(
  response: Response,
  schema: Schema,
): Promise<z.output<Schema>> {
  const body: unknown = await response.json();
  return schema.parse(body);
}

export async function registerOwnerPasskey(app: Hono): Promise<SoftwareAuthenticator> {
  const authenticator = createSoftwareAuthenticator(RELYING_PARTY_ID);
  const options = await requestJson(app, '/api/auth/registration/options', {
    method: 'POST',
    body: { code: TEST_SECRETS['bootstrap-code'] },
  });
  const challengeCookie = readCookieHeader(options);
  const { challenge } = await readJson(options, challengeSchema);
  await requestJson(app, '/api/auth/registration/verification', {
    method: 'POST',
    body: { response: authenticator.register(challenge, PASSKEY_ORIGIN) },
    cookie: challengeCookie,
  });
  return authenticator;
}

export async function registerClient(
  app: Hono,
  clientAddress = DEFAULT_CLIENT_ADDRESS,
): Promise<string> {
  const registration = await requestJson(app, '/oauth/register', {
    method: 'POST',
    body: { client_name: 'Claude', redirect_uris: [ASSISTANT_CALLBACK] },
    clientAddress,
  });
  return (await readJson(registration, registeredClientSchema)).client_id;
}

export function authorizationParameters(
  clientId: string,
  overrides: AuthorizationParameters = {},
): AuthorizationParameters {
  return {
    response_type: 'code',
    client_id: clientId,
    redirect_uri: ASSISTANT_CALLBACK,
    code_challenge: RFC_7636_CHALLENGE,
    code_challenge_method: 'S256',
    state: 'opaque-state',
    ...overrides,
  };
}

export async function authorize(
  app: Hono,
  authorization: AuthorizationParameters,
): Promise<Response> {
  return await requestJson(
    app,
    `/oauth/authorize?${new URLSearchParams(authorization).toString()}`,
  );
}

export async function readSignedConsentQuery(
  app: Hono,
  authorization: AuthorizationParameters,
): Promise<string> {
  const location = (await authorize(app, authorization)).headers.get('location') ?? '';
  return new URL(location).search.slice(1);
}

export async function startConsent(app: Hono, oauthQuery: string) {
  const response = await requestJson(app, '/oauth/authorize/options', {
    method: 'POST',
    body: { oauthQuery },
  });
  return await readJson(response, consentOptionsSchema);
}

export async function approveSignedConsent(
  app: Hono,
  authenticator: SoftwareAuthenticator,
  oauthQuery: string,
  assertion: AssertionOptions = {},
): Promise<Response> {
  const { options } = await startConsent(app, oauthQuery);
  return await requestJson(app, '/oauth/authorize/approval', {
    method: 'POST',
    body: {
      oauthQuery,
      response: authenticator.authenticate(options.challenge, PASSKEY_ORIGIN, assertion),
    },
  });
}

export async function approveConsent(
  app: Hono,
  authenticator: SoftwareAuthenticator,
  authorization: AuthorizationParameters,
  assertion: AssertionOptions = {},
): Promise<Response> {
  const oauthQuery = await readSignedConsentQuery(app, authorization);
  return await approveSignedConsent(app, authenticator, oauthQuery, assertion);
}

export async function postForm(
  app: Hono,
  path: string,
  form: Readonly<Record<string, string>>,
): Promise<Response> {
  return await app.request(
    `${TEST_HOST}${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form).toString(),
    },
    lambdaEnvironmentFrom(DEFAULT_CLIENT_ADDRESS),
  );
}

export async function exchangeCode(app: Hono, clientId: string, code: string): Promise<Response> {
  return await postForm(app, '/oauth/token', {
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    redirect_uri: ASSISTANT_CALLBACK,
    code_verifier: RFC_7636_VERIFIER,
  });
}

export async function readIssuedCode(approval: Response): Promise<string> {
  const { redirectTo } = await readJson(approval, redirectToSchema);
  const code = new URL(redirectTo).searchParams.get('code');
  if (code === null) throw new Error(`approval answered no code: ${redirectTo}`);
  return code;
}

export async function connectAssistant(
  app: Hono,
  authenticator?: SoftwareAuthenticator,
): Promise<AssistantTokens> {
  const owner = authenticator ?? (await registerOwnerPasskey(app));
  const clientId = await registerClient(app);
  const approval = await approveConsent(app, owner, authorizationParameters(clientId));
  const tokenResponse = await exchangeCode(app, clientId, await readIssuedCode(approval));
  const tokens = await readJson(tokenResponse, tokenSchema);
  return { clientId, accessToken: tokens.access_token, refreshToken: tokens.refresh_token };
}

export async function openMcpClient(app: Hono, accessToken: string): Promise<Client> {
  const client = new Client({ name: 'talos-e2e', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(MCP_URL), {
      requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
      fetch: async (url, init) => await app.request(url.toString(), init),
    }),
  );
  return client;
}

export async function openAssistant(harness: AssistantHarness): Promise<Client> {
  const tokens = await connectAssistant(harness.app);
  return await openMcpClient(harness.app, tokens.accessToken);
}

function parseToolText(text: string): unknown {
  try {
    const body: unknown = JSON.parse(text);
    return body;
  } catch {
    return text;
  }
}

export async function callTool(
  client: Client,
  name: string,
  toolArguments: Record<string, unknown> = {},
): Promise<ToolReply> {
  const reply = await client.callTool({ name, arguments: toolArguments });
  const [content] = textContentSchema.parse(reply.content);
  return { isError: reply.isError === true, body: parseToolText(content?.text ?? '') };
}

export async function callToolText(
  client: Client,
  name: string,
  toolArguments: Record<string, unknown> = {},
): Promise<string> {
  const reply = await client.callTool({ name, arguments: toolArguments });
  const [content] = textContentSchema.parse(reply.content);
  return content?.text ?? '';
}

export async function postToMcp(
  app: Hono,
  body: unknown,
  authorization?: string,
): Promise<Response> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };
  if (authorization !== undefined) headers.authorization = authorization;
  return await app.request(MCP_URL, { method: 'POST', headers, body: JSON.stringify(body) });
}
