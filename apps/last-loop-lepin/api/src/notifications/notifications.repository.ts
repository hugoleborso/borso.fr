import { and, eq, inArray } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import type { DeliveryKey, PushLocale } from './notifications.core';
import {
  followsTable,
  notificationDeliveriesTable,
  pushLocaleSchema,
  pushSubscriptionsTable,
  vapidKeyPairTable,
} from './notifications.schema';

export interface PushSubscriptionRecord {
  readonly deviceId: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
  readonly locale: PushLocale;
  readonly accountId: string | null;
  readonly wantsShotgunOpening: boolean;
  readonly createdAt: Date;
}

export interface SubscriptionWrite {
  readonly deviceId: string;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
  readonly locale: PushLocale;
  readonly accountId: string | null;
  readonly wantsShotgunOpening: boolean | null;
  readonly createdAt: Date;
}

export interface Follow {
  readonly editionSlug: string;
  readonly deviceId: string;
  readonly runnerSlug: string;
  readonly createdAt: Date;
}

export type VapidKeyPairRow = Omit<typeof vapidKeyPairTable.$inferSelect, 'id'>;

type PushSubscriptionRow = typeof pushSubscriptionsTable.$inferSelect;

const VAPID_KEY_PAIR_ID = 1;

function toSubscription(row: PushSubscriptionRow): PushSubscriptionRecord {
  return { ...row, locale: pushLocaleSchema.parse(row.locale) };
}

function selectUpdatedColumns(write: SubscriptionWrite) {
  return {
    endpoint: write.endpoint,
    p256dh: write.p256dh,
    auth: write.auth,
    locale: write.locale,
    ...(write.accountId === null ? {} : { accountId: write.accountId }),
    ...(write.wantsShotgunOpening === null
      ? {}
      : { wantsShotgunOpening: write.wantsShotgunOpening }),
  };
}

// @FollowsBlueprint repository-idempotent-upsert
export async function saveSubscription(write: SubscriptionWrite): Promise<void> {
  await getDatabase()
    .insert(pushSubscriptionsTable)
    .values({ ...write, wantsShotgunOpening: write.wantsShotgunOpening ?? false })
    .onConflictDoUpdate({
      target: pushSubscriptionsTable.deviceId,
      set: selectUpdatedColumns(write),
    });
}

// @FollowsBlueprint repository-query
export async function findSubscription(deviceId: string): Promise<PushSubscriptionRecord | null> {
  const rows = await getDatabase()
    .select()
    .from(pushSubscriptionsTable)
    .where(eq(pushSubscriptionsTable.deviceId, deviceId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : toSubscription(row);
}

export async function deleteSubscriptions(deviceIds: readonly string[]): Promise<void> {
  if (deviceIds.length === 0) return;
  await getDatabase()
    .delete(pushSubscriptionsTable)
    .where(inArray(pushSubscriptionsTable.deviceId, [...deviceIds]));
}

// @FollowsBlueprint repository-query
export async function listSubscriptionsOfAccounts(
  accountIds: readonly string[],
): Promise<readonly PushSubscriptionRecord[]> {
  if (accountIds.length === 0) return [];
  const rows = await getDatabase()
    .select()
    .from(pushSubscriptionsTable)
    .where(inArray(pushSubscriptionsTable.accountId, [...accountIds]));
  return rows.map(toSubscription);
}

// @FollowsBlueprint repository-query
export async function listSubscriptionsWantingShotgunOpening(): Promise<
  readonly PushSubscriptionRecord[]
> {
  const rows = await getDatabase()
    .select()
    .from(pushSubscriptionsTable)
    .where(eq(pushSubscriptionsTable.wantsShotgunOpening, true));
  return rows.map(toSubscription);
}

// @FollowsBlueprint repository-query
export async function listSubscriptionsOfDevices(
  deviceIds: readonly string[],
): Promise<readonly PushSubscriptionRecord[]> {
  if (deviceIds.length === 0) return [];
  const rows = await getDatabase()
    .select()
    .from(pushSubscriptionsTable)
    .where(inArray(pushSubscriptionsTable.deviceId, [...deviceIds]));
  return rows.map(toSubscription);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function saveFollow(follow: Follow): Promise<void> {
  await getDatabase().insert(followsTable).values(follow).onConflictDoNothing();
}

export async function deleteFollow(follow: Omit<Follow, 'createdAt'>): Promise<void> {
  await getDatabase()
    .delete(followsTable)
    .where(
      and(
        eq(followsTable.editionSlug, follow.editionSlug),
        eq(followsTable.deviceId, follow.deviceId),
        eq(followsTable.runnerSlug, follow.runnerSlug),
      ),
    );
}

// @FollowsBlueprint repository-query
export async function listFollowedRunnerSlugs(
  editionSlug: string,
  deviceId: string,
): Promise<readonly string[]> {
  const rows = await getDatabase()
    .select({ runnerSlug: followsTable.runnerSlug })
    .from(followsTable)
    .where(and(eq(followsTable.editionSlug, editionSlug), eq(followsTable.deviceId, deviceId)));
  return rows.map((row) => row.runnerSlug).toSorted();
}

// @FollowsBlueprint repository-query
export async function listFollowerDeviceIds(
  editionSlug: string,
  runnerSlug: string,
): Promise<readonly string[]> {
  const rows = await getDatabase()
    .select({ deviceId: followsTable.deviceId })
    .from(followsTable)
    .where(and(eq(followsTable.editionSlug, editionSlug), eq(followsTable.runnerSlug, runnerSlug)));
  return rows.map((row) => row.deviceId);
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didClaimDelivery(key: DeliveryKey, sentAt: Date): Promise<boolean> {
  const written = await getDatabase()
    .insert(notificationDeliveriesTable)
    .values({ ...key, sentAt })
    .onConflictDoNothing()
    .returning({ kind: notificationDeliveriesTable.kind });
  return written.length > 0;
}

export async function findVapidKeyPair(): Promise<VapidKeyPairRow | null> {
  const [pair] = await getDatabase()
    .select({ publicKey: vapidKeyPairTable.publicKey, privateKey: vapidKeyPairTable.privateKey })
    .from(vapidKeyPairTable)
    .where(eq(vapidKeyPairTable.id, VAPID_KEY_PAIR_ID));
  return pair ?? null;
}

export async function insertVapidKeyPairUnlessPresent(pair: VapidKeyPairRow): Promise<void> {
  await getDatabase()
    .insert(vapidKeyPairTable)
    .values({ id: VAPID_KEY_PAIR_ID, ...pair })
    .onConflictDoNothing();
}
