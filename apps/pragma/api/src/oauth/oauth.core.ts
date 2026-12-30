import { z } from 'zod';
import { isAcceptedRedirectUri } from '@borso/shared/oauth/redirect-uri';
import type { ClientRegistration } from './oauth.schema';
import type {
  AssistantGrantRow,
  AssistantGrantSummary,
  AuthorizationServerMetadata,
  ProtectedResourceMetadata,
} from './oauth.types';

export const MILLISECONDS_PER_SECOND = 1_000;
export const SECONDS_PER_MINUTE = 60;
export const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
export const MILLISECONDS_PER_DAY =
  HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND;
const UNUSED_CLIENT_LIFETIME_DAYS = 30;

export const UNUSED_CLIENT_LIFETIME_MS = UNUSED_CLIENT_LIFETIME_DAYS * MILLISECONDS_PER_DAY;

export const PRAGMA_SCOPE = 'pragma';
export const AUTHORIZATION_CODE_GRANT = 'authorization_code';
export const REFRESH_TOKEN_GRANT = 'refresh_token';
const RESOURCE_NAME = 'pragma';
const MCP_PATH = '/mcp';
const PROTECTED_RESOURCE_METADATA_PATH = '/.well-known/oauth-protected-resource';
const AUTHORIZATION_CODE_RESPONSE_TYPE = 'code';
const PROMPT_PARAMETER = 'prompt';
const CONSENT_PROMPT = 'consent';
const PKCE_METHOD = 'S256';
const CLIENT_NAME_HOST_SEPARATOR = ', ';
const PUBLIC_CLIENT_AUTH_METHOD = 'none';
const BEARER_HEADER_METHOD = 'header';

// @FollowsBlueprint core-decision
export function selectProtectedResource(issuer: string): string {
  return `${issuer}${MCP_PATH}`;
}

export function selectProtectedResourceMetadataUrl(issuer: string): string {
  return `${issuer}${PROTECTED_RESOURCE_METADATA_PATH}${MCP_PATH}`;
}

export function describeAuthorizationServer(issuer: string): AuthorizationServerMetadata {
  return {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    revocation_endpoint: `${issuer}/oauth/revoke`,
    response_types_supported: [AUTHORIZATION_CODE_RESPONSE_TYPE],
    grant_types_supported: [AUTHORIZATION_CODE_GRANT, REFRESH_TOKEN_GRANT],
    code_challenge_methods_supported: [PKCE_METHOD],
    token_endpoint_auth_methods_supported: [PUBLIC_CLIENT_AUTH_METHOD],
    revocation_endpoint_auth_methods_supported: [PUBLIC_CLIENT_AUTH_METHOD],
    scopes_supported: [PRAGMA_SCOPE],
  };
}

export function describeProtectedResource(issuer: string): ProtectedResourceMetadata {
  return {
    resource: selectProtectedResource(issuer),
    resource_name: RESOURCE_NAME,
    authorization_servers: [issuer],
    scopes_supported: [PRAGMA_SCOPE],
    bearer_methods_supported: [BEARER_HEADER_METHOD],
  };
}

export interface PublicClientRegistration extends ClientRegistration {
  readonly client_name: string;
  readonly token_endpoint_auth_method: typeof PUBLIC_CLIENT_AUTH_METHOD;
  readonly grant_types: string[];
  readonly response_types: string[];
  readonly application_type: ApplicationType;
}

type ApplicationType = 'native' | 'web';

const LOOPBACK_HTTP_PREFIX = 'http:';

function selectApplicationType(redirectUris: readonly string[]): ApplicationType {
  return redirectUris.some((uri) => uri.startsWith(LOOPBACK_HTTP_PREFIX)) ? 'native' : 'web';
}

export type ClientRegistrationVerdict =
  | { kind: 'invalid-redirect-uri' }
  | { kind: 'valid'; registration: PublicClientRegistration };

function selectClientName(registration: ClientRegistration): string {
  const hosts = new Set(registration.redirect_uris.map((uri) => new URL(uri).hostname));
  return registration.client_name ?? [...hosts].join(CLIENT_NAME_HOST_SEPARATOR);
}

export function judgeClientRegistration(
  registration: ClientRegistration,
): ClientRegistrationVerdict {
  if (!registration.redirect_uris.every(isAcceptedRedirectUri)) {
    return { kind: 'invalid-redirect-uri' };
  }
  return {
    kind: 'valid',
    registration: {
      ...registration,
      client_name: selectClientName(registration),
      token_endpoint_auth_method: PUBLIC_CLIENT_AUTH_METHOD,
      grant_types: [AUTHORIZATION_CODE_GRANT, REFRESH_TOKEN_GRANT],
      response_types: [AUTHORIZATION_CODE_RESPONSE_TYPE],
      application_type: selectApplicationType(registration.redirect_uris),
    },
  };
}

export function withConsentPrompt(authorizationUrl: string): string {
  const url = new URL(authorizationUrl);
  url.searchParams.set(PROMPT_PARAMETER, CONSENT_PROMPT);
  return url.toString();
}

const ERROR_PAGE_PATH = '/error';
const ERROR_PARAMETER = 'error';
const INVALID_REQUEST = 'invalid_request';
const REFUSAL_BY_ERROR_PAGE_ERROR: ReadonlyMap<string, string> = new Map([
  ['invalid_redirect', 'invalid_redirect_uri'],
]);

export function readErrorPageRefusal(location: string, issuer: string): string | null {
  if (!URL.canParse(location)) return null;
  const url = new URL(location);
  if (`${url.origin}${url.pathname}` !== `${issuer}${ERROR_PAGE_PATH}`) return null;
  const error = url.searchParams.get(ERROR_PARAMETER) ?? INVALID_REQUEST;
  return REFUSAL_BY_ERROR_PAGE_ERROR.get(error) ?? error;
}

const oauthErrorSchema = z.object({ error: z.string() });

export function readOAuthErrorCode(body: unknown): string | null {
  const refusal = oauthErrorSchema.safeParse(body);
  return refusal.success ? refusal.data.error : null;
}

export type TokenAnswer = 'grant-created' | 'grant-refused' | 'other';

const INVALID_GRANT = 'invalid_grant';

export function classifyTokenAnswer(
  isIssued: boolean,
  grantType: string,
  refusal: string | null,
): TokenAnswer {
  if (isIssued) return grantType === AUTHORIZATION_CODE_GRANT ? 'grant-created' : 'other';
  return refusal === INVALID_GRANT ? 'grant-refused' : 'other';
}

export function nameGrantType(grantType: string): string {
  const knownGrants = [AUTHORIZATION_CODE_GRANT, REFRESH_TOKEN_GRANT];
  return knownGrants.find((known) => known === grantType) ?? 'unsupported';
}

export function selectSweepFloor(now: Date): Date {
  return new Date(now.getTime() - UNUSED_CLIENT_LIFETIME_MS);
}

export function summarizeAssistantGrant(row: AssistantGrantRow, now: Date): AssistantGrantSummary {
  return {
    id: row.id,
    clientName: row.clientName ?? row.clientId,
    createdAt: row.createdAt ?? now,
    lastUsedAt: row.lastUsedAt,
  };
}

const FIRST_FAILED_STATUS = 500;

export function hasServerFailed(status: number): boolean {
  return status >= FIRST_FAILED_STATUS;
}
