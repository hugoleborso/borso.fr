import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';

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
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const accountSessionsTable = pgTable('account_sessions', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
});

const MAXIMUM_ID_TOKEN_LENGTH = 4_096;

export const googleSignInInputSchema = z.object({
  credential: z.string().min(1).max(MAXIMUM_ID_TOKEN_LENGTH),
});
