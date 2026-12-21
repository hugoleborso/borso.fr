import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import {
  anonymousUserColumns,
  authUserBaseColumns,
} from '@borso/shared/account-handling/account-handling-schema';
import { MAXIMUM_PASSWORD_LENGTH, MINIMUM_PASSWORD_LENGTH } from '@domain/account.types';
import { PLAYER_COLOURS } from '@domain/game-settings.types';
import { MAXIMUM_NICKNAME_LENGTH } from '../games/games.schema';

// @FollowsBlueprint schema-dsql-constraints
export const authUserTable = pgTable('auth_user', {
  ...authUserBaseColumns(),
  email: text('email').notNull().unique(),
  ...anonymousUserColumns(),
  colour: text('colour', { enum: PLAYER_COLOURS }),
});

// @FollowsBlueprint schema-dsql-constraints
export const accountAttemptTable = pgTable('account_attempt', {
  bucketKey: text('bucket_key').primaryKey(),
  count: integer('count').notNull(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true, mode: 'date' }).notNull(),
});

const nicknameSchema = z.string().trim().min(1).max(MAXIMUM_NICKNAME_LENGTH);
const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
const passwordSchema = z.string().min(MINIMUM_PASSWORD_LENGTH).max(MAXIMUM_PASSWORD_LENGTH);
const tokenSchema = z.string().min(1);

export const guestSchema = z.object({ nickname: nicknameSchema.optional() }).strict();

export const signUpSchema = z
  .object({ email: emailSchema, password: passwordSchema, nickname: nicknameSchema })
  .strict();

export const passwordSignInSchema = z
  .object({ email: emailSchema, password: z.string().min(1) })
  .strict();

export const googleSignInSchema = z.object({ idToken: tokenSchema }).strict();

export const passkeySignInSchema = z.object({ response: z.unknown() }).strict();

export const passkeyRegistrationSchema = z.object({ response: z.unknown() }).strict();

export const passwordResetRequestSchema = z.object({ email: emailSchema }).strict();

export const passwordResetSchema = z
  .object({ token: tokenSchema, password: passwordSchema })
  .strict();

export const emailVerificationSchema = z.object({ token: tokenSchema }).strict();

export const profileChangeSchema = z
  .object({ nickname: nicknameSchema.optional(), colour: z.enum(PLAYER_COLOURS).optional() })
  .strict();

export type SignUpInput = z.infer<typeof signUpSchema>;
export type PasswordSignInInput = z.infer<typeof passwordSignInSchema>;
export type PasswordResetInput = z.infer<typeof passwordResetSchema>;
export type ProfileChangeInput = z.infer<typeof profileChangeSchema>;
