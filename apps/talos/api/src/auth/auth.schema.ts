import { zValidator } from '@hono/zod-validator';
import { authUserBaseColumns } from '@borso/shared/account-handling/account-handling-schema';
import {
  customType,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { rejectInvalidInput } from '../helpers/validation/invalid-input.hook';

const MAXIMUM_BOOTSTRAP_CODE_LENGTH = 200;

const bytea = customType<{ data: Buffer; default: false }>({
  dataType() {
    return 'bytea';
  },
});

// @FollowsBlueprint schema-dsql-constraints
export const passkeyTable = pgTable('passkey', {
  id: uuid('id').primaryKey().defaultRandom(),
  credentialId: text('credential_id').notNull(),
  publicKey: bytea('public_key').notNull(),
  signCounter: integer('sign_counter').notNull(),
  transports: text('transports').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const webauthnChallengeTable = pgTable('webauthn_challenge', {
  challenge: text('challenge').primaryKey(),
  purpose: text('purpose').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const sessionTable = pgTable('session', {
  id: text('id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
});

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

export const authUserTable = pgTable('auth_user', {
  ...authUserBaseColumns(),
  login: text('login').notNull().unique(),
});

export const authAttemptTable = pgTable('auth_attempt', {
  ipHash: text('ip_hash').primaryKey(),
  attempts: integer('attempts').notNull(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const registrationOptionsSchema = z.object({
  code: z.string().max(MAXIMUM_BOOTSTRAP_CODE_LENGTH).optional(),
});

export const webauthnResponseSchema = z.object({ response: z.unknown() });

export const passkeyIdSchema = z.object({ id: z.uuid() });

export const registrationOptionsValidator = zValidator(
  'json',
  registrationOptionsSchema,
  rejectInvalidInput,
);

export const webauthnResponseValidator = zValidator(
  'json',
  webauthnResponseSchema,
  rejectInvalidInput,
);

export const passkeyIdValidator = zValidator('param', passkeyIdSchema, rejectInvalidInput);
