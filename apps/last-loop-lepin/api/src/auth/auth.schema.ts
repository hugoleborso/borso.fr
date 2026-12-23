import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { authUserBaseColumns } from '@borso/shared/account-handling/account-handling-schema';
import {
  MAXIMUM_DISPLAY_NAME_LENGTH,
  MAXIMUM_EMAIL_LENGTH,
  MAXIMUM_PASSWORD_LENGTH,
  MINIMUM_PASSWORD_LENGTH,
} from '@domain/account-limits.core';

export const SIGN_IN_METHODS = ['google', 'password'] as const;

export type SignInMethod = (typeof SIGN_IN_METHODS)[number];

// @FollowsBlueprint schema-dsql-constraints
export const accountsTable = pgTable('accounts', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  birthDate: text('birth_date'),
  emergencyContactName: text('emergency_contact_name'),
  emergencyContactPhone: text('emergency_contact_phone'),
  phone: text('phone'),
  licenceOrPpsNumber: text('licence_or_pps_number'),
  signInMethod: text('sign_in_method', { enum: SIGN_IN_METHODS }),
  googleSubject: text('google_subject'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const accountSessionsTable = pgTable('account_sessions', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
});

// @FollowsBlueprint schema-dsql-constraints
export const passwordCredentialsTable = pgTable('password_credentials', {
  email: text('email').primaryKey(),
  accountId: text('account_id').notNull(),
  passwordHash: text('password_hash').notNull(),
  mustChoosePassword: boolean('must_choose_password').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
});

function attemptWindowTable(name: string) {
  return pgTable(name, {
    email: text('email').primaryKey(),
    attemptCount: integer('attempt_count').notNull(),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true, mode: 'date' }).notNull(),
  });
}

export type AttemptWindowTable = ReturnType<typeof attemptWindowTable>;

export const passwordSignInFailuresTable = attemptWindowTable('password_sign_in_failures');

export const passwordResetRequestsTable = attemptWindowTable('password_reset_requests');

// @FollowsBlueprint schema-dsql-constraints
export const authUserTable = pgTable('auth_user', {
  ...authUserBaseColumns(),
  email: text('email').notNull().unique(),
  mustChoosePassword: boolean('must_choose_password').default(false).notNull(),
});

export const GOOGLE_PROVIDER_ID = 'google';

export const PASSWORD_PROVIDER_ID = 'credential';

const MAXIMUM_ID_TOKEN_LENGTH = 4_096;

const MAXIMUM_RESET_TOKEN_LENGTH = 128;

export const googleSignInInputSchema = z.object({
  credential: z.string().min(1).max(MAXIMUM_ID_TOKEN_LENGTH),
});

const emailInputSchema = z.email().max(MAXIMUM_EMAIL_LENGTH);

const newPasswordSchema = z.string().min(MINIMUM_PASSWORD_LENGTH).max(MAXIMUM_PASSWORD_LENGTH);

export const passwordSignInInputSchema = z.object({
  email: emailInputSchema,
  password: z.string().min(1).max(MAXIMUM_PASSWORD_LENGTH),
  newPassword: newPasswordSchema.optional(),
});

export const passwordResetInputSchema = z.object({
  email: emailInputSchema,
  temporaryPassword: newPasswordSchema,
});

export const passwordResetRequestInputSchema = z.object({ email: emailInputSchema });

export const newPasswordInputSchema = z.object({
  token: z.string().min(1).max(MAXIMUM_RESET_TOKEN_LENGTH),
  password: newPasswordSchema,
});

export const passwordSignUpInputSchema = z.object({
  email: emailInputSchema,
  password: newPasswordSchema,
  displayName: z.string().trim().min(1).max(MAXIMUM_DISPLAY_NAME_LENGTH),
});
