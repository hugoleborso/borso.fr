import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { authUserBaseColumns } from '@borso/shared/account-handling/account-handling-schema';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { isPseudoAllowed, normalizePseudo } from '@domain/pseudo.core';

// @FollowsBlueprint schema-dsql-constraints
export const authUserTable = pgTable('auth_user', {
  ...authUserBaseColumns(),
  email: text('email').notNull().unique(),
  username: text('username').notNull().unique(),
  displayUsername: text('display_username').notNull(),
  goalPoints: integer('goal_points').notNull(),
  isAdmin: boolean('is_admin').default(false).notNull(),
  photoKey: text('photo_key'),
});

// @FollowsBlueprint schema-dsql-constraints
export const accountAttemptTable = pgTable('account_attempt', {
  bucketKey: text('bucket_key').primaryKey(),
  count: integer('count').notNull(),
  windowStartedAt: timestamp('window_started_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const goalPointsSchema = z
  .number()
  .int()
  .min(INPUT_BOUNDS.goalPoints.minimum)
  .max(INPUT_BOUNDS.goalPoints.maximum);

export const signUpSchema = z
  .object({
    pseudo: z.string().transform(normalizePseudo).refine(isPseudoAllowed),
    password: z
      .string()
      .min(INPUT_BOUNDS.passwordLength.minimum)
      .max(INPUT_BOUNDS.passwordLength.maximum),
    goalPoints: goalPointsSchema,
  })
  .strict();

export const signInSchema = z
  .object({
    pseudo: z.string().transform(normalizePseudo).pipe(z.string().min(1)),
    password: z.string().min(1),
  })
  .strict();

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
