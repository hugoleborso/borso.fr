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

export interface AssistantGrantRow {
  readonly id: string;
  readonly clientId: string;
  readonly clientName: string | null;
  readonly createdAt: Date | null;
  readonly lastUsedAt: Date | null;
}

export interface AssistantGrantSummary {
  readonly id: string;
  readonly clientName: string;
  readonly createdAt: Date;
  readonly lastUsedAt: Date | null;
}

export type ConsentDecision = 'allow' | 'deny';
