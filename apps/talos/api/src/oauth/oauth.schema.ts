import { zValidator } from '@hono/zod-validator';
import { pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { rejectInvalidInput } from '../helpers/validation/invalid-input.hook';
import { CLIENT_NAME_MAX_LENGTH } from './oauth.core';

const REDIRECT_URI_MAX_LENGTH = 2_000;
const REDIRECT_URIS_MAX_COUNT = 10;
const METADATA_LIST_MAX_COUNT = 10;
const METADATA_FIELD_MAX_LENGTH = 200;
const CLIENT_ID_MAX_LENGTH = 100;
const STATE_MAX_LENGTH = 1_000;
const SCOPE_MAX_LENGTH = 1_000;
const CODE_CHALLENGE_MAX_LENGTH = 200;

// @FollowsBlueprint schema-dsql-constraints
export const oauthClientTable = pgTable('oauth_client', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: text('redirect_uris').notNull(),
  registeredAt: timestamp('registered_at', { withTimezone: true, mode: 'date' }).notNull(),
  registeredFrom: text('registered_from').notNull(),
});

export const oauthAuthorizationCodeTable = pgTable('oauth_authorization_code', {
  codeHash: text('code_hash').primaryKey(),
  clientId: text('client_id').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  codeChallenge: text('code_challenge').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const oauthGrantTable = pgTable(
  'oauth_grant',
  {
    id: uuid('id').primaryKey(),
    clientId: text('client_id').notNull(),
    accessTokenHash: text('access_token_hash').notNull(),
    accessExpiresAt: timestamp('access_expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    refreshFamily: text('refresh_family').notNull(),
    refreshExpiresAt: timestamp('refresh_expires_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('oauth_grant_access_token_hash_unique').on(table.accessTokenHash),
    uniqueIndex('oauth_grant_refresh_token_hash_unique').on(table.refreshTokenHash),
    uniqueIndex('oauth_grant_refresh_family_unique').on(table.refreshFamily),
  ],
);

export const assistantGrantUseTable = pgTable('assistant_grant_use', {
  clientId: text('client_id').primaryKey(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true, mode: 'date' }).notNull(),
});

const metadataListSchema = z
  .array(z.string().max(METADATA_FIELD_MAX_LENGTH))
  .max(METADATA_LIST_MAX_COUNT)
  .optional();

export const clientRegistrationSchema = z.object({
  redirect_uris: z
    .array(z.string().min(1).max(REDIRECT_URI_MAX_LENGTH))
    .min(1)
    .max(REDIRECT_URIS_MAX_COUNT),
  client_name: z.string().trim().min(1).max(CLIENT_NAME_MAX_LENGTH).optional(),
  grant_types: metadataListSchema,
  response_types: metadataListSchema,
  token_endpoint_auth_method: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  scope: z.string().max(SCOPE_MAX_LENGTH).optional(),
});

export type ClientRegistration = z.infer<typeof clientRegistrationSchema>;

export const authorizationQuerySchema = z.object({
  response_type: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  client_id: z.string().max(CLIENT_ID_MAX_LENGTH).optional(),
  redirect_uri: z.string().max(REDIRECT_URI_MAX_LENGTH).optional(),
  code_challenge: z.string().max(CODE_CHALLENGE_MAX_LENGTH).optional(),
  code_challenge_method: z.string().max(METADATA_FIELD_MAX_LENGTH).optional(),
  state: z.string().max(STATE_MAX_LENGTH).optional(),
  scope: z.string().max(SCOPE_MAX_LENGTH).optional(),
  resource: z.string().max(REDIRECT_URI_MAX_LENGTH).optional(),
});

export type AuthorizationQuery = z.infer<typeof authorizationQuerySchema>;

const OAUTH_QUERY_MAX_LENGTH = 8_000;

const oauthQuerySchema = z.string().max(OAUTH_QUERY_MAX_LENGTH);

export const consentOptionsSchema = z.object({ oauthQuery: oauthQuerySchema });

export const consentApprovalSchema = z.object({
  oauthQuery: oauthQuerySchema,
  response: z.unknown(),
});

export const grantIdParamSchema = z.object({ id: z.uuid() });

export const consentOptionsValidator = zValidator('json', consentOptionsSchema, rejectInvalidInput);
export const consentApprovalValidator = zValidator(
  'json',
  consentApprovalSchema,
  rejectInvalidInput,
);
export const grantIdParamValidator = zValidator('param', grantIdParamSchema, rejectInvalidInput);
