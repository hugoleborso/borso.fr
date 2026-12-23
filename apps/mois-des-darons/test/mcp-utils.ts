import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Hono } from 'hono';
import { z } from 'zod';
import { createApp } from '@api/app';
import type { Browser } from './account-utils';

export const ISSUER = 'http://localhost:5182';
export const ASSISTANT_NAME = 'Claude';
export const ASSISTANT_CALLBACK = 'http://127.0.0.1:47823/callback';
export const STATE = 'opaque-state';
const PROTECTED_RESOURCE = `${ISSUER}/mcp`;
const RFC_7636_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const RFC_7636_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

const registeredClientSchema = z.object({
  client_id: z.string().min(1),
  token_endpoint_auth_method: z.literal('none'),
});
const redirectAnswerSchema = z.strictObject({ redirectTo: z.url() });
const TOKEN_LIFETIME_SECONDS = 3_600;
const REUSE_WINDOW_SECONDS = 2;

const tokensSchema = z.object({
  access_token: z.string().min(20),
  token_type: z.literal('Bearer'),
  expires_in: z
    .int()
    .min(TOKEN_LIFETIME_SECONDS - REUSE_WINDOW_SECONDS)
    .max(TOKEN_LIFETIME_SECONDS),
  refresh_token: z.string().min(20),
});
const grantsSchema = z.strictObject({
  grants: z.array(
    z.strictObject({ id: z.guid(), clientName: z.string(), createdAt: z.iso.datetime() }),
  ),
});
const toolContentSchema = z.tuple([z.object({ type: z.literal('text'), text: z.string() })]);
const protocolErrorSchema = z.object({ error: z.string() });

type Fields = Readonly<Record<string, string>>;

export interface AssistantTokens {
  readonly clientId: string;
  readonly accessToken: string;
  readonly refreshToken: string;
}

const app = createApp();

async function readJson<Schema extends z.ZodType>(
  response: Response,
  schema: Schema,
): Promise<z.infer<Schema>> {
  const body: unknown = await response.json();
  return schema.parse(body);
}

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export async function readProtocolError(response: Response): Promise<string> {
  return (await readJson(response, protocolErrorSchema)).error;
}

export async function askRegistration(body: unknown): Promise<Response> {
  return await app.request('/oauth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function registerAssistant(name = ASSISTANT_NAME): Promise<string> {
  const response = await askRegistration({
    client_name: name,
    redirect_uris: [ASSISTANT_CALLBACK],
  });
  return (await readJson(response, registeredClientSchema)).client_id;
}

export async function askAuthorization(
  clientId: string,
  overrides: Fields = {},
  cookie = '',
): Promise<Response> {
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: ASSISTANT_CALLBACK,
    code_challenge: RFC_7636_CHALLENGE,
    code_challenge_method: 'S256',
    state: STATE,
    scope: 'mois-des-darons',
    resource: PROTECTED_RESOURCE,
    ...overrides,
  });
  return await app.request(`/oauth/authorize?${query.toString()}`, { headers: { cookie } });
}

export function readLocation(response: Response): URL {
  return new URL(response.headers.get('location') ?? '');
}

export async function openConsentPage(clientId: string): Promise<string> {
  return readLocation(await askAuthorization(clientId)).search.slice(1);
}

export async function askConsent(
  browser: Browser,
  oauthQuery: string,
  decision: 'allow' | 'deny' = 'allow',
): Promise<Response> {
  return await browser.request('POST', '/api/oauth/consent', { decision, oauthQuery });
}

export async function readRedirect(response: Response): Promise<URL> {
  return new URL((await readJson(response, redirectAnswerSchema)).redirectTo);
}

export async function obtainCode(browser: Browser, clientId: string): Promise<string> {
  const consent = await askConsent(browser, await openConsentPage(clientId));
  return (await readRedirect(consent)).searchParams.get('code') ?? '';
}

export async function postForm(path: string, fields: Fields): Promise<Response> {
  return await app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  });
}

export async function askTokens(
  clientId: string,
  code: string,
  overrides: Fields = {},
): Promise<Response> {
  return await postForm('/oauth/token', {
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    redirect_uri: ASSISTANT_CALLBACK,
    code_verifier: RFC_7636_VERIFIER,
    resource: PROTECTED_RESOURCE,
    ...overrides,
  });
}

export async function askRefresh(clientId: string, refreshToken: string): Promise<Response> {
  return await postForm('/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
  });
}

export async function readTokens(clientId: string, response: Response): Promise<AssistantTokens> {
  const tokens = await readJson(response, tokensSchema);
  return { clientId, accessToken: tokens.access_token, refreshToken: tokens.refresh_token };
}

export async function connectAssistant(
  browser: Browser,
  name = ASSISTANT_NAME,
): Promise<AssistantTokens> {
  const clientId = await registerAssistant(name);
  return await readTokens(clientId, await askTokens(clientId, await obtainCode(browser, clientId)));
}

export async function readGrants(browser: Browser) {
  return (await readJson(await browser.request('GET', '/api/assistant-grants'), grantsSchema))
    .grants;
}

export interface ToolReply {
  readonly isError: boolean;
  readonly text: string;
}

export class ToolCaller {
  private constructor(
    public readonly client: Client,
    public readonly tokens: AssistantTokens,
    private readonly clock: { now: Date },
  ) {}

  public static async connect(browser: Browser, now: string): Promise<ToolCaller> {
    const clock = { now: new Date(now) };
    const tokens = await connectAssistant(browser);
    const client = await openToolClient(
      createApp(() => clock.now),
      tokens.accessToken,
    );
    return new ToolCaller(client, tokens, clock);
  }

  public moveClock(now: string): void {
    this.clock.now = new Date(now);
  }

  public async call(name: string, input: Record<string, unknown> = {}): Promise<ToolReply> {
    const reply = await this.client.callTool({ name, arguments: input });
    const [content] = toolContentSchema.parse(reply.content);
    return { isError: reply.isError === true, text: content.text };
  }

  public async read(name: string, input: Record<string, unknown> = {}): Promise<unknown> {
    const reply = await this.call(name, input);
    if (reply.isError) throw new TypeError(`${name} answered ${reply.text}`);
    const body: unknown = JSON.parse(reply.text);
    return body;
  }
}

export async function openToolClient(toolApp: Hono, accessToken: string): Promise<Client> {
  const client = new Client({ name: ASSISTANT_NAME, version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(PROTECTED_RESOURCE), {
      requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
      fetch: async (url, init) => await toolApp.request(url.toString(), init),
    }),
  );
  return client;
}

export function refusal(code: string): ToolReply {
  return { isError: true, text: JSON.stringify({ error: code }) };
}
