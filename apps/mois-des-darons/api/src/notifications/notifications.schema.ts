import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';

const ENDPOINT_MAX_LENGTH = 2_000;
const DEVICE_KEY_MAX_LENGTH = 500;

// @FollowsBlueprint schema-dsql-constraints
export const pushSubscriptionTable = pgTable('push_subscription', {
  endpoint: text('endpoint').primaryKey(),
  memberId: text('member_id').notNull(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
});

// @FollowsBlueprint schema-dsql-constraints
export const vapidKeyPairTable = pgTable('vapid_key_pair', {
  id: integer('id').primaryKey(),
  publicKey: text('public_key').notNull(),
  privateKey: text('private_key').notNull(),
});

const endpointSchema = z.url({ protocol: /^https$/u }).max(ENDPOINT_MAX_LENGTH);
const deviceKeySchema = z.string().min(1).max(DEVICE_KEY_MAX_LENGTH);

export const pushSubscriptionInputSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: deviceKeySchema, auth: deviceKeySchema }),
});

export const pushSubscriptionRemovalSchema = z.object({ endpoint: endpointSchema });

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;
