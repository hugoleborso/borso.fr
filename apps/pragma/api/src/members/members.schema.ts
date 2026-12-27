import {
  MEMBER_EMAIL_MAX_LENGTH,
  MEMBER_FIRST_NAME_MAX_LENGTH,
  MEMBER_PHONE_MAX_LENGTH,
} from '@domain/input-limits.core';
import { pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';
import { referenceSchema } from '../mcp/tool-input.schema';

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;

export const memberTable = pgTable('member', {
  id: uuid('id').primaryKey().defaultRandom(),
  firstName: text('first_name').notNull(),
  color: text('color').notNull(),
  avatarS3Key: text('avatar_s3_key'),
  phone: text('phone'),
  email: text('email'),
});

export const memberInstrumentTable = pgTable(
  'member_instrument',
  {
    memberId: uuid('member_id').notNull(),
    instrumentId: uuid('instrument_id').notNull(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.instrumentId] })],
);

const AVATAR_S3_KEY_MAX = 512;

export const firstNameSchema = z.string().trim().min(1).max(MEMBER_FIRST_NAME_MAX_LENGTH);
export const colorSchema = z
  .string()
  .regex(HEX_COLOR_PATTERN, 'expected hex color like #abc or #aabbcc');
export const avatarS3KeySchema = z.string().min(1).max(AVATAR_S3_KEY_MAX).nullable();

export const phoneSchema = z.string().trim().max(MEMBER_PHONE_MAX_LENGTH).nullable();
export const emailSchema = z
  .string()
  .trim()
  .regex(z.regexes.email, { error: 'Invalid email address' })
  .max(MEMBER_EMAIL_MAX_LENGTH)
  .nullable();

export const memberContactSchema = z.object({
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  seen: seenValuesSchema.optional(),
});

export const createMemberSchema = z.object({
  id: z.guid().optional(),
  firstName: firstNameSchema,
  color: colorSchema.optional(),
  avatarS3Key: avatarS3KeySchema.optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
});

export const updateMemberSchema = z.object({
  firstName: firstNameSchema.optional(),
  color: colorSchema.optional(),
  avatarS3Key: avatarS3KeySchema.optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  seen: seenValuesSchema.optional(),
});

export const memberInstrumentAssignmentSchema = z.object({
  instrumentIds: z.array(z.guid()),
  instrumentIdsSeen: z.array(z.guid()).optional(),
});

export const memberIdParamSchema = z.object({ id: z.guid() });
export const memberReferenceToolInputSchema = z.object({ member: referenceSchema });
export const memberInstrumentAssignmentToolInputSchema = memberReferenceToolInputSchema.extend({
  instruments: z.array(referenceSchema),
  instrumentsSeen: z.array(referenceSchema).optional(),
});
