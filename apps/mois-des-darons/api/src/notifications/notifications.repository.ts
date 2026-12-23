import { and, eq, inArray } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { pushSubscriptionTable, vapidKeyPairTable } from './notifications.schema';

export type PushSubscriptionRow = typeof pushSubscriptionTable.$inferSelect;
export type VapidKeyPair = Omit<typeof vapidKeyPairTable.$inferSelect, 'id'>;

const VAPID_KEY_PAIR_ID = 1;

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertSubscription(subscription: PushSubscriptionRow): Promise<void> {
  await getDatabase()
    .insert(pushSubscriptionTable)
    .values(subscription)
    .onConflictDoUpdate({ target: pushSubscriptionTable.endpoint, set: subscription });
}

export async function deleteSubscriptionOfMember(
  endpoint: string,
  memberId: string,
): Promise<void> {
  await getDatabase()
    .delete(pushSubscriptionTable)
    .where(
      and(
        eq(pushSubscriptionTable.endpoint, endpoint),
        eq(pushSubscriptionTable.memberId, memberId),
      ),
    );
}

export async function deleteSubscriptions(endpoints: readonly string[]): Promise<void> {
  if (endpoints.length === 0) return;
  await getDatabase()
    .delete(pushSubscriptionTable)
    .where(inArray(pushSubscriptionTable.endpoint, [...endpoints]));
}

// @FollowsBlueprint repository-query
export async function listSubscriptionsOfMembers(
  memberIds: readonly string[],
): Promise<PushSubscriptionRow[]> {
  if (memberIds.length === 0) return [];
  return await getDatabase()
    .select()
    .from(pushSubscriptionTable)
    .where(inArray(pushSubscriptionTable.memberId, [...memberIds]));
}

export async function findVapidKeyPair(): Promise<VapidKeyPair | null> {
  const [pair] = await getDatabase()
    .select({ publicKey: vapidKeyPairTable.publicKey, privateKey: vapidKeyPairTable.privateKey })
    .from(vapidKeyPairTable)
    .where(eq(vapidKeyPairTable.id, VAPID_KEY_PAIR_ID));
  return pair ?? null;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function insertVapidKeyPairUnlessPresent(pair: VapidKeyPair): Promise<void> {
  await getDatabase()
    .insert(vapidKeyPairTable)
    .values({ id: VAPID_KEY_PAIR_ID, ...pair })
    .onConflictDoNothing();
}
