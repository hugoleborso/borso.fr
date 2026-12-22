import {
  boolean,
  customType,
  index,
  integer,
  type PgTable,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

function storedAsJson(value: unknown): string {
  return JSON.stringify(value);
}

function readFromJson(value: string): unknown {
  const decoded: unknown = JSON.parse(value);
  return decoded;
}

export const jsonText = customType<{ data: unknown; driverData: string }>({
  dataType: () => 'text',
  toDriver: storedAsJson,
  fromDriver: readFromJson,
});

function moment(name: string) {
  return timestamp(name, { withTimezone: true, mode: 'date' });
}

// @FollowsBlueprint schema-dsql-constraints
export function authUserBaseColumns() {
  return {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    image: text('image'),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  };
}

export function anonymousUserColumns() {
  return {
    isAnonymous: boolean('is_anonymous').default(false).notNull(),
  };
}

export const authSessionTable = pgTable(
  'auth_session',
  {
    id: text('id').primaryKey(),
    expiresAt: moment('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id').notNull(),
  },
  (table) => [index('auth_session_user_id_idx').on(table.userId)],
);

export const authAccountTable = pgTable(
  'auth_account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: moment('access_token_expires_at'),
    refreshTokenExpiresAt: moment('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [
    index('auth_account_user_id_idx').on(table.userId),
    index('auth_account_provider_account_idx').on(table.providerId, table.accountId),
  ],
);

export const authVerificationTable = pgTable(
  'auth_verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: moment('expires_at').notNull(),
    createdAt: moment('created_at').notNull(),
    updatedAt: moment('updated_at').notNull(),
  },
  (table) => [index('auth_verification_identifier_idx').on(table.identifier)],
);

export const authPasskeyTable = pgTable(
  'auth_passkey',
  {
    id: text('id').primaryKey(),
    name: text('name'),
    publicKey: text('public_key').notNull(),
    userId: text('user_id').notNull(),
    credentialID: text('credential_id').notNull().unique(),
    counter: integer('counter').notNull(),
    deviceType: text('device_type').notNull(),
    backedUp: boolean('backed_up').notNull(),
    transports: text('transports'),
    createdAt: moment('created_at'),
    aaguid: text('aaguid'),
  },
  (table) => [index('auth_passkey_user_id_idx').on(table.userId)],
);

export const authOAuthClientTable = pgTable(
  'auth_oauth_client',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id').notNull().unique(),
    clientSecret: text('client_secret'),
    clientDiscoveryId: text('client_discovery_id'),
    disabled: boolean('disabled').default(false),
    skipConsent: boolean('skip_consent'),
    enableEndSession: boolean('enable_end_session'),
    subjectType: text('subject_type'),
    scopes: jsonText('scopes'),
    clientCredentialsScopes: jsonText('client_credentials_scopes'),
    userId: text('user_id'),
    createdAt: moment('created_at'),
    updatedAt: moment('updated_at'),
    name: text('name'),
    uri: text('uri'),
    icon: text('icon'),
    contacts: jsonText('contacts'),
    tos: text('tos'),
    policy: text('policy'),
    softwareId: text('software_id'),
    softwareVersion: text('software_version'),
    softwareStatement: text('software_statement'),
    redirectUris: jsonText('redirect_uris').notNull(),
    postLogoutRedirectUris: jsonText('post_logout_redirect_uris'),
    backchannelLogoutUri: text('backchannel_logout_uri'),
    backchannelLogoutSessionRequired: boolean('backchannel_logout_session_required'),
    tokenEndpointAuthMethod: text('token_endpoint_auth_method'),
    applicationType: text('application_type'),
    jwks: text('jwks'),
    jwksUri: text('jwks_uri'),
    grantTypes: jsonText('grant_types'),
    responseTypes: jsonText('response_types'),
    requirePKCE: boolean('require_pkce'),
    dpopBoundAccessTokens: boolean('dpop_bound_access_tokens').default(false),
    referenceId: text('reference_id'),
    metadata: jsonText('metadata'),
  },
  (table) => [index('auth_oauth_client_user_id_idx').on(table.userId)],
);

export const authOAuthResourceTable = pgTable('auth_oauth_resource', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull().unique(),
  name: text('name').notNull(),
  accessTokenTtl: integer('access_token_ttl'),
  refreshTokenTtl: integer('refresh_token_ttl'),
  signingAlgorithm: text('signing_algorithm'),
  signingKeyId: text('signing_key_id'),
  allowedScopes: jsonText('allowed_scopes'),
  customClaims: jsonText('custom_claims'),
  dpopBoundAccessTokensRequired: boolean('dpop_bound_access_tokens_required').default(false),
  disabled: boolean('disabled').default(false),
  createdAt: moment('created_at'),
  updatedAt: moment('updated_at'),
  policyVersion: integer('policy_version').default(1),
  metadata: jsonText('metadata'),
});

export const authOAuthClientResourceTable = pgTable(
  'auth_oauth_client_resource',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id').notNull(),
    resourceId: text('resource_id').notNull(),
    metadata: jsonText('metadata'),
    createdAt: moment('created_at'),
  },
  (table) => [
    index('auth_oauth_client_resource_client_id_idx').on(table.clientId),
    index('auth_oauth_client_resource_resource_id_idx').on(table.resourceId),
  ],
);

export const authOAuthRefreshTokenTable = pgTable(
  'auth_oauth_refresh_token',
  {
    id: text('id').primaryKey(),
    token: text('token').notNull().unique(),
    clientId: text('client_id').notNull(),
    sessionId: text('session_id'),
    userId: text('user_id').notNull(),
    referenceId: text('reference_id'),
    authorizationCodeId: text('authorization_code_id'),
    resources: jsonText('resources'),
    requestedUserInfoClaims: jsonText('requested_user_info_claims'),
    expiresAt: moment('expires_at'),
    createdAt: moment('created_at'),
    revoked: moment('revoked'),
    rotatedAt: moment('rotated_at'),
    rotationReplayResponse: text('rotation_replay_response'),
    rotationReplayExpiresAt: moment('rotation_replay_expires_at'),
    authTime: moment('auth_time'),
    confirmation: jsonText('confirmation'),
    scopes: jsonText('scopes').notNull(),
  },
  (table) => [
    index('auth_oauth_refresh_token_client_id_idx').on(table.clientId),
    index('auth_oauth_refresh_token_session_id_idx').on(table.sessionId),
    index('auth_oauth_refresh_token_user_id_idx').on(table.userId),
    index('auth_oauth_refresh_token_authorization_code_id_idx').on(table.authorizationCodeId),
  ],
);

export const authOAuthAccessTokenTable = pgTable(
  'auth_oauth_access_token',
  {
    id: text('id').primaryKey(),
    token: text('token').unique(),
    clientId: text('client_id').notNull(),
    sessionId: text('session_id'),
    userId: text('user_id'),
    referenceId: text('reference_id'),
    authorizationCodeId: text('authorization_code_id'),
    resources: jsonText('resources'),
    requestedUserInfoClaims: jsonText('requested_user_info_claims'),
    refreshId: text('refresh_id'),
    expiresAt: moment('expires_at'),
    createdAt: moment('created_at'),
    revoked: moment('revoked'),
    confirmation: jsonText('confirmation'),
    scopes: jsonText('scopes').notNull(),
  },
  (table) => [
    index('auth_oauth_access_token_client_id_idx').on(table.clientId),
    index('auth_oauth_access_token_session_id_idx').on(table.sessionId),
    index('auth_oauth_access_token_user_id_idx').on(table.userId),
    index('auth_oauth_access_token_authorization_code_id_idx').on(table.authorizationCodeId),
    index('auth_oauth_access_token_refresh_id_idx').on(table.refreshId),
  ],
);

export const authOAuthConsentTable = pgTable(
  'auth_oauth_consent',
  {
    id: text('id').primaryKey(),
    clientId: text('client_id').notNull(),
    userId: text('user_id'),
    referenceId: text('reference_id'),
    resources: jsonText('resources'),
    requestedUserInfoClaims: jsonText('requested_user_info_claims'),
    scopes: jsonText('scopes').notNull(),
    createdAt: moment('created_at'),
    updatedAt: moment('updated_at'),
  },
  (table) => [
    index('auth_oauth_consent_client_id_idx').on(table.clientId),
    index('auth_oauth_consent_user_id_idx').on(table.userId),
  ],
);

export const authOAuthClientAssertionTable = pgTable('auth_oauth_client_assertion', {
  id: text('id').primaryKey(),
  expiresAt: moment('expires_at').notNull(),
});

export const authSigningSecretTable = pgTable('auth_signing_secret', {
  id: integer('id').primaryKey(),
  secret: text('secret').notNull(),
  createdAt: moment('created_at').notNull(),
});

export const sharedAccountHandlingTables = {
  session: authSessionTable,
  account: authAccountTable,
  verification: authVerificationTable,
  passkey: authPasskeyTable,
  oauthClient: authOAuthClientTable,
  oauthResource: authOAuthResourceTable,
  oauthClientResource: authOAuthClientResourceTable,
  oauthRefreshToken: authOAuthRefreshTokenTable,
  oauthAccessToken: authOAuthAccessTokenTable,
  oauthConsent: authOAuthConsentTable,
  oauthClientAssertion: authOAuthClientAssertionTable,
} as const;

export type AccountHandlingTables = typeof sharedAccountHandlingTables & {
  readonly user: PgTable;
};
