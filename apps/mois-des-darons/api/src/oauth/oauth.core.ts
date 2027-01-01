import { isAcceptedRedirectUri } from '@borso/shared/oauth/redirect-uri';
import type { ClientRegistration } from './oauth.schema';

export const ASSISTANT_SCOPE = 'mois-des-darons';
export const PROTECTED_RESOURCE_NAME = 'Mois des darons';
const AUTHORIZATION_CODE_GRANT = 'authorization_code';
const REFRESH_TOKEN_GRANT = 'refresh_token';
const MCP_PATH = '/mcp';
const PROTECTED_RESOURCE_METADATA_PATH = '/.well-known/oauth-protected-resource';
const AUTHORIZATION_CODE_RESPONSE_TYPE = 'code';
const PROMPT_PARAMETER = 'prompt';
const CONSENT_PROMPT = 'consent';
const PKCE_METHOD = 'S256';
const CLIENT_NAME_HOST_SEPARATOR = ', ';
const PUBLIC_CLIENT_AUTH_METHOD = 'none';
const BEARER_HEADER_METHOD = 'header';
const LOOPBACK_HTTP_PREFIX = 'http:';
const ERROR_PAGE_PATH = '/error';
const LOCATION_HEADER = 'location';
const ERROR_PARAMETER = 'error';
const INVALID_REQUEST = 'invalid_request';
const BAD_REQUEST = 400;
const SERVER_ERROR = 500;

const REFUSAL_BY_ERROR_PAGE_ERROR: ReadonlyMap<string, string> = new Map([
  ['invalid_redirect', 'invalid_redirect_uri'],
]);

export interface PublicClientRegistration extends ClientRegistration {
  readonly client_name: string;
  readonly token_endpoint_auth_method: typeof PUBLIC_CLIENT_AUTH_METHOD;
  readonly grant_types: string[];
  readonly response_types: string[];
  readonly application_type: 'native' | 'web';
}

export type ClientRegistrationVerdict =
  | { readonly kind: 'invalid-redirect-uri' }
  | { readonly kind: 'valid'; readonly registration: PublicClientRegistration };

export interface StoredAssistantGrant {
  readonly id: string;
  readonly clientId: string;
  readonly clientName: string | null;
  readonly createdAt: Date | null;
}

export interface AssistantGrantView {
  readonly id: string;
  readonly clientName: string;
  readonly createdAt: string | null;
}

export function selectProtectedResource(issuer: string): string {
  return `${issuer}${MCP_PATH}`;
}

export function selectProtectedResourceMetadataUrl(issuer: string): string {
  return `${issuer}${PROTECTED_RESOURCE_METADATA_PATH}${MCP_PATH}`;
}

export function describeAuthorizationServer(issuer: string) {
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
    scopes_supported: [ASSISTANT_SCOPE],
  };
}

export function describeProtectedResource(issuer: string) {
  return {
    resource: selectProtectedResource(issuer),
    resource_name: PROTECTED_RESOURCE_NAME,
    authorization_servers: [issuer],
    scopes_supported: [ASSISTANT_SCOPE],
    bearer_methods_supported: [BEARER_HEADER_METHOD],
  };
}

function selectApplicationType(redirectUris: readonly string[]): 'native' | 'web' {
  return redirectUris.some((uri) => uri.startsWith(LOOPBACK_HTTP_PREFIX)) ? 'native' : 'web';
}

function selectClientName(registration: ClientRegistration): string {
  const hosts = new Set(registration.redirect_uris.map((uri) => new URL(uri).hostname));
  return registration.client_name ?? [...hosts].join(CLIENT_NAME_HOST_SEPARATOR);
}

// @FollowsBlueprint core-decision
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

function readErrorPageRefusal(location: string, issuer: string): string | null {
  if (!URL.canParse(location)) return null;
  const url = new URL(location);
  if (`${url.origin}${url.pathname}` !== `${issuer}${ERROR_PAGE_PATH}`) return null;
  const error = url.searchParams.get(ERROR_PARAMETER) ?? INVALID_REQUEST;
  return REFUSAL_BY_ERROR_PAGE_ERROR.get(error) ?? error;
}

export function buildProtocolRefusal(error: string): Response {
  return Response.json({ error }, { status: BAD_REQUEST });
}

export function withoutErrorPage(answer: Response, issuer: string): Response {
  const refusal = readErrorPageRefusal(String(answer.headers.get(LOCATION_HEADER)), issuer);
  return refusal === null ? answer : buildProtocolRefusal(refusal);
}

export function acknowledgeRevocation(answer: Response): Response {
  return answer.status < SERVER_ERROR ? Response.json({}) : answer;
}

export function projectAssistantGrant(grant: StoredAssistantGrant): AssistantGrantView {
  return {
    id: grant.id,
    clientName: grant.clientName ?? grant.clientId,
    createdAt: grant.createdAt?.toISOString() ?? null,
  };
}
