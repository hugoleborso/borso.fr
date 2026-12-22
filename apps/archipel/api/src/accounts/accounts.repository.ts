import type { PlayerColour } from '@domain/game-settings.types';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { type Database, type DatabaseExecutor, getDatabase } from '../database/client';
import { authAccountTable, authPasskeyTable } from '../database/schema';
import { gameTable, seatTable } from '../games/games.schema';
import { friendGroupMemberTable } from '../groups/groups.schema';
import { accountAttemptTable, authUserTable } from './accounts.schema';

const PASSWORD_PROVIDER = 'credential';

export type PlayerRow = Pick<
  typeof authUserTable.$inferSelect,
  'id' | 'name' | 'email' | 'emailVerified' | 'isAnonymous' | 'colour'
>;

export interface PlayerLink {
  readonly anonymousUserId: string;
  readonly newUserId: string;
}

export interface ProfileChange {
  readonly name?: string | undefined;
  readonly colour?: PlayerColour | undefined;
}

export function lendAccountHandlingDatabase(): Database {
  return getDatabase();
}

// @FollowsBlueprint repository-query
export async function findPlayer(playerId: string): Promise<PlayerRow | null> {
  const [row] = await getDatabase()
    .select({
      id: authUserTable.id,
      name: authUserTable.name,
      email: authUserTable.email,
      emailVerified: authUserTable.emailVerified,
      isAnonymous: authUserTable.isAnonymous,
      colour: authUserTable.colour,
    })
    .from(authUserTable)
    .where(eq(authUserTable.id, playerId));
  return row ?? null;
}

export async function listAccountProviders(playerId: string): Promise<readonly string[]> {
  const rows = await getDatabase()
    .select({ providerId: authAccountTable.providerId })
    .from(authAccountTable)
    .where(eq(authAccountTable.userId, playerId));
  return rows.map((row) => row.providerId);
}

export async function countPasskeys(playerId: string): Promise<number> {
  const [row] = await getDatabase()
    .select({ count: sql<number>`count(*)::int` })
    .from(authPasskeyTable)
    .where(eq(authPasskeyTable.userId, playerId));
  return row?.count ?? 0;
}

export async function keepPlayer(playerId: string, now: Date): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({ isAnonymous: false, updatedAt: now })
    .where(eq(authUserTable.id, playerId));
}

export interface GuestReturn {
  readonly playerId: string;
  readonly placeholderEmail: string;
}

// @FollowsBlueprint repository-owned-transaction
export async function returnToGuest(guest: GuestReturn, now: Date): Promise<void> {
  await getDatabase().transaction(async (executor) => {
    await executor
      .delete(authAccountTable)
      .where(
        and(
          eq(authAccountTable.userId, guest.playerId),
          eq(authAccountTable.providerId, PASSWORD_PROVIDER),
        ),
      );
    await executor
      .update(authUserTable)
      .set({
        email: guest.placeholderEmail,
        emailVerified: false,
        isAnonymous: true,
        updatedAt: now,
      })
      .where(eq(authUserTable.id, guest.playerId));
  });
}

export async function changeProfile(
  playerId: string,
  change: ProfileChange,
  now: Date,
): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({
      updatedAt: now,
      ...(change.name === undefined ? {} : { name: change.name }),
      ...(change.colour === undefined ? {} : { colour: change.colour }),
    })
    .where(eq(authUserTable.id, playerId));
}

async function holdGamesOfPlayer(
  executor: DatabaseExecutor,
  playerId: string,
): Promise<readonly string[]> {
  const seated = await executor
    .select({ gameCode: seatTable.gameCode })
    .from(seatTable)
    .where(eq(seatTable.playerId, playerId));
  const codes = seated.map((seat) => seat.gameCode);
  await executor
    .update(gameTable)
    .set({ hostSeat: sql`${gameTable.hostSeat}` })
    .where(inArray(gameTable.code, codes));
  return codes;
}

async function moveSeats(executor: DatabaseExecutor, link: PlayerLink): Promise<void> {
  const codes = await holdGamesOfPlayer(executor, link.anonymousUserId);
  const heldByAccount = executor
    .select({ gameCode: seatTable.gameCode })
    .from(seatTable)
    .where(eq(seatTable.playerId, link.newUserId));
  await executor
    .update(seatTable)
    .set({ playerId: null })
    .where(
      and(eq(seatTable.playerId, link.anonymousUserId), inArray(seatTable.gameCode, heldByAccount)),
    );
  await executor
    .update(seatTable)
    .set({ playerId: link.newUserId })
    .where(and(eq(seatTable.playerId, link.anonymousUserId), inArray(seatTable.gameCode, codes)));
}

// @FollowsBlueprint repository-owned-transaction
export async function movePlayerRecords(link: PlayerLink): Promise<void> {
  await getDatabase().transaction(async (executor) => {
    await moveSeats(executor, link);
    const memberships = await executor
      .select({
        groupId: friendGroupMemberTable.groupId,
        joinedAt: friendGroupMemberTable.joinedAt,
      })
      .from(friendGroupMemberTable)
      .where(eq(friendGroupMemberTable.playerId, link.anonymousUserId));
    if (memberships.length === 0) return;
    await executor
      .insert(friendGroupMemberTable)
      .values(memberships.map((membership) => ({ ...membership, playerId: link.newUserId })))
      .onConflictDoNothing();
    await executor.delete(friendGroupMemberTable).where(
      and(
        eq(friendGroupMemberTable.playerId, link.anonymousUserId),
        inArray(
          friendGroupMemberTable.groupId,
          memberships.map((membership) => membership.groupId),
        ),
      ),
    );
  });
}

export interface AttemptBucketRow {
  readonly count: number;
  readonly windowStartedAt: Date;
}

// @FollowsBlueprint repository-atomic-counter
export async function countAccountAttempt(
  bucketKey: string,
  now: Date,
  windowFloor: Date,
): Promise<AttemptBucketRow> {
  const isWindowOver = sql`${accountAttemptTable.windowStartedAt} <= ${windowFloor.toISOString()}::timestamptz`;
  const [row] = await getDatabase()
    .insert(accountAttemptTable)
    .values({ bucketKey, count: 1, windowStartedAt: now })
    .onConflictDoUpdate({
      target: accountAttemptTable.bucketKey,
      set: {
        count: sql`CASE WHEN ${isWindowOver} THEN 1 ELSE ${accountAttemptTable.count} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${isWindowOver} THEN ${now.toISOString()}::timestamptz ELSE ${accountAttemptTable.windowStartedAt} END`,
      },
    })
    .returning({
      count: accountAttemptTable.count,
      windowStartedAt: accountAttemptTable.windowStartedAt,
    });
  if (row === undefined) throw new Error('account_attempt upsert returned no row');
  return row;
}
