import type { Hono } from 'hono';
import { createApp } from '../api/src/app';
import { getAccountHandling } from '../api/src/auth/account-handling.adapter';
import { OWNER_PASSKEY_USER, SESSION_COOKIE_NAME } from '../api/src/auth/auth.core';
import { insertUserIfMissing } from '../api/src/auth/auth.repository';
import { buildSessionCookieHeader } from '../api/src/auth/session-token.utils';
import { type SecretName, useSecretReader } from '../api/src/helpers/secrets/secrets.setup';

export const TEST_HOST = 'http://localhost';
export const TEST_SECRETS: Partial<Record<SecretName, string>> = {
  'bootstrap-code': 'code-de-test',
  'notify-secret': 'secret-de-notification',
  'agent-token-lecture': 'jeton-agent-lecture',
  'agent-token-mac': 'jeton-agent-mac',
  'vapid-public':
    'BETuWdutrn7_RTt1NXs7g5lGCtPBs9g7cfeZlYtFmaSaDzDaWnPnBfWCZFxi8lBChY9S6kMLWGySeXdwmyv9LQ4',
  'vapid-private': '1QIrIuxi_wMMNHRAiyIY6XKW6UsnRDmf38w-yg13VxU',
};

export interface TestContext {
  readonly app: Hono;
}

// @FollowsBlueprint test-fixtures-object-mother
export function useTestSecrets(overrides: Partial<Record<SecretName, string>> = {}): void {
  const secrets = { ...TEST_SECRETS, ...overrides };
  useSecretReader(async (name) => await Promise.resolve(secrets[name]));
}

export function buildTestContext(): TestContext {
  useTestSecrets();
  return { app: createApp() };
}

export async function signIn(now = new Date()): Promise<string> {
  const accountHandling = await getAccountHandling();
  const context = await accountHandling.$context;
  await insertUserIfMissing(
    { id: OWNER_PASSKEY_USER.id, name: OWNER_PASSKEY_USER.name, login: OWNER_PASSKEY_USER.name },
    now,
  );
  const session = await context.internalAdapter.createSession(OWNER_PASSKEY_USER.id);
  return buildSessionCookieHeader(SESSION_COOKIE_NAME, session.token, context.secret);
}

export interface JsonRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  readonly body?: unknown;
  readonly cookie?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly clientAddress?: string;
}

export const DEFAULT_CLIENT_ADDRESS = '203.0.113.250';

export function lambdaEnvironmentFrom(sourceIp: string): unknown {
  return { event: { requestContext: { http: { sourceIp } } } };
}

export async function requestJson(
  app: Hono,
  path: string,
  options: JsonRequestOptions = {},
): Promise<Response> {
  return await app.request(
    `${TEST_HOST}${path}`,
    {
      method: options.method ?? 'GET',
      headers: {
        'content-type': 'application/json',
        ...(options.cookie === undefined ? {} : { cookie: options.cookie }),
        ...options.headers,
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    },
    lambdaEnvironmentFrom(options.clientAddress ?? DEFAULT_CLIENT_ADDRESS),
  );
}

const COOKIE_PAIR = /^([^=;]+=[^;]*)/;

export function readCookieHeader(...responses: readonly Response[]): string {
  return responses
    .flatMap((response) => response.headers.getSetCookie())
    .map((cookie) => COOKIE_PAIR.exec(cookie)?.[1] ?? '')
    .filter((pair) => !pair.endsWith('='))
    .join('; ');
}

export function joinCookies(...cookies: readonly string[]): string {
  return cookies.filter((cookie) => cookie !== '').join('; ');
}
