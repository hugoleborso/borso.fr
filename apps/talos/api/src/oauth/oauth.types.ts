import type { AuthenticationOptions } from '../auth/passkey.adapter';

export type OAuthErrorCode =
  | 'invalid_request'
  | 'invalid_client'
  | 'invalid_client_metadata'
  | 'invalid_redirect_uri'
  | 'invalid_grant'
  | 'invalid_target'
  | 'unsupported_grant_type'
  | 'unsupported_response_type'
  | 'access_denied';

// @FollowsBlueprint domain-types-module
export interface AuthorizationServerMetadata {
  readonly issuer: string;
  readonly authorization_endpoint: string;
  readonly token_endpoint: string;
  readonly registration_endpoint: string;
  readonly revocation_endpoint: string;
  readonly response_types_supported: readonly string[];
  readonly grant_types_supported: readonly string[];
  readonly code_challenge_methods_supported: readonly string[];
  readonly token_endpoint_auth_methods_supported: readonly string[];
  readonly revocation_endpoint_auth_methods_supported: readonly string[];
  readonly scopes_supported: readonly string[];
}

export interface ProtectedResourceMetadata {
  readonly resource: string;
  readonly resource_name: string;
  readonly authorization_servers: readonly string[];
  readonly scopes_supported: readonly string[];
  readonly bearer_methods_supported: readonly string[];
}

export interface ClientRegistrationRequest {
  readonly client_name: string;
  readonly redirect_uris: readonly string[];
  readonly grant_types: readonly string[];
  readonly response_types: readonly string[];
  readonly token_endpoint_auth_method: 'none';
  readonly application_type: 'native';
}

export interface AuthorizationRequest {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly codeChallenge: string;
  readonly state: string | undefined;
}

export interface AssistantClient {
  readonly id: string;
  readonly name: string;
  readonly redirectUris: readonly string[];
}

export interface AssistantGrantSummary {
  readonly id: string;
  readonly clientName: string | null;
  readonly authTime: Date | null;
  readonly createdAt: Date | null;
  readonly lastUsedAt: Date | null;
}

export interface ConsentOptions {
  readonly clientName: string;
  readonly options: AuthenticationOptions;
  readonly refusalRedirect: string;
}

export class AssistantTokenReplayedError extends Error {
  public readonly clientId: string;

  constructor(clientId: string) {
    super(`refresh token replayed by client ${clientId}`);
    this.name = 'AssistantTokenReplayedError';
    this.clientId = clientId;
  }
}

export interface ListedAssistantGrant {
  readonly id: string;
  readonly clientName: string | null;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
}
