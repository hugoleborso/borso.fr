import { boolean, integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { editionSlugSchema } from '../edition/edition.schema';
import { runnerSlugSchema } from '../runner/runner.schema';
import { PUSH_LOCALES } from './notifications.core';

const ENDPOINT_MAX_LENGTH = 2_000;
const DEVICE_KEY_MAX_LENGTH = 500;
const SECURE_SCHEME_PREFIX = 'https://';

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

// @FollowsBlueprint schema-dsql-constraints
export const pushSubscriptionsTable = pgTable('push_subscriptions', {
  deviceId: text('device_id').primaryKey(),
  endpoint: text('endpoint').notNull(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  locale: text('locale').notNull(),
  accountId: text('account_id'),
  wantsShotgunOpening: boolean('wants_shotgun_opening').notNull(),
  createdAt: instant('created_at').notNull(),
});

// @FollowsBlueprint schema-dsql-constraints
export const followsTable = pgTable(
  'follows',
  {
    editionSlug: text('edition_slug').notNull(),
    deviceId: text('device_id').notNull(),
    runnerSlug: text('runner_slug').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.editionSlug, table.deviceId, table.runnerSlug] })],
);

// @FollowsBlueprint schema-dsql-constraints
export const notificationDeliveriesTable = pgTable(
  'notification_deliveries',
  {
    kind: text('kind').notNull(),
    subjectKey: text('subject_key').notNull(),
    sentAt: instant('sent_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.kind, table.subjectKey] })],
);

// @FollowsBlueprint schema-dsql-constraints
export const vapidKeyPairTable = pgTable('vapid_key_pair', {
  id: integer('id').primaryKey(),
  publicKey: text('public_key').notNull(),
  privateKey: text('private_key').notNull(),
});

const endpointSchema = z
  .url()
  .max(ENDPOINT_MAX_LENGTH)
  .refine((endpoint) => endpoint.startsWith(SECURE_SCHEME_PREFIX), {
    message: 'a push endpoint is https',
  });

const deviceKeySchema = z.string().min(1).max(DEVICE_KEY_MAX_LENGTH);

export const pushLocaleSchema = z.enum(PUSH_LOCALES);

export const deviceIdParamSchema = z.object({ deviceId: z.uuid() });

export const pushSubscriptionInputSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: deviceKeySchema, auth: deviceKeySchema }),
  locale: pushLocaleSchema,
  wantsShotgunOpening: z.boolean().optional(),
});

export const followParamSchema = z.object({
  edition: editionSlugSchema,
  runner: runnerSlugSchema,
});

export const deviceQuerySchema = z.object({ deviceId: z.uuid() });

export const followedEditionParamSchema = z.object({ edition: editionSlugSchema });

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;
