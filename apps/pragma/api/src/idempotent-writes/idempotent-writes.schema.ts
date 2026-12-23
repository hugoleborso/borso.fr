import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { z } from 'zod';

// @FollowsBlueprint schema-identity-free-of-database-constraints
export const idempotentWriteTable = pgTable('idempotent_write', {
  key: uuid('key').primaryKey(),
  memberId: uuid('member_id'),
  visitorFingerprint: text('visitor_fingerprint'),
  requestFingerprint: text('request_fingerprint').notNull(),
  status: integer('status'),
  contentType: text('content_type'),
  body: text('body'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
  answeredAt: timestamp('answered_at', { withTimezone: true, mode: 'date' }),
});

export const idempotencyKeySchema = z.guid();
