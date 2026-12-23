import type { GameSettings } from '@domain/game-settings.types';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { authUserTable } from '../accounts/accounts.schema';
import { getDatabase } from '../database/client';
import { gameTable, seatTable, storedSettingsSchema } from '../games/games.schema';
import type { GroupGameRow, GroupRow, MemberProfile, MembershipRow } from './group-view.core';
import { friendGroupMemberTable, friendGroupTable } from './groups.schema';

export interface SnapshotRow {
  readonly code: string;
  readonly settings: GameSettings;
  readonly snapshot: string;
  readonly finishedAt: Date | null;
}

export type GroupSeatRow = Pick<
  typeof seatTable.$inferSelect,
  'gameCode' | 'seatIndex' | 'kind' | 'playerId' | 'nickname' | 'botLevel' | 'colour'
>;

export interface GroupToCreate {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly memberIds: readonly string[];
  readonly gameCode: string | null;
}

function parseSettings(text: string): GameSettings {
  const settings: unknown = JSON.parse(text);
  return storedSettingsSchema.parse(settings);
}

// @FollowsBlueprint repository-query
export async function listGroupIdsOf(playerId: string): Promise<string[]> {
  const rows = await getDatabase()
    .select({ groupId: friendGroupMemberTable.groupId })
    .from(friendGroupMemberTable)
    .where(eq(friendGroupMemberTable.playerId, playerId));
  return rows.map((row) => row.groupId);
}

export async function isGroupMember(groupId: string, playerId: string): Promise<boolean> {
  const [row] = await getDatabase()
    .select({ groupId: friendGroupMemberTable.groupId })
    .from(friendGroupMemberTable)
    .where(
      and(
        eq(friendGroupMemberTable.groupId, groupId),
        eq(friendGroupMemberTable.playerId, playerId),
      ),
    )
    .limit(1);
  return row !== undefined;
}

export async function listGroups(groupIds: readonly string[]): Promise<GroupRow[]> {
  if (groupIds.length === 0) return [];
  return await getDatabase()
    .select()
    .from(friendGroupTable)
    .where(inArray(friendGroupTable.id, [...groupIds]));
}

export async function listMemberships(groupIds: readonly string[]): Promise<MembershipRow[]> {
  if (groupIds.length === 0) return [];
  return await getDatabase()
    .select({ groupId: friendGroupMemberTable.groupId, playerId: friendGroupMemberTable.playerId })
    .from(friendGroupMemberTable)
    .where(inArray(friendGroupMemberTable.groupId, [...groupIds]));
}

export async function listProfiles(playerIds: readonly string[]): Promise<MemberProfile[]> {
  if (playerIds.length === 0) return [];
  return await getDatabase()
    .select({ id: authUserTable.id, name: authUserTable.name, colour: authUserTable.colour })
    .from(authUserTable)
    .where(inArray(authUserTable.id, [...new Set(playerIds)]));
}

export async function listGroupGames(groupIds: readonly string[]): Promise<GroupGameRow[]> {
  if (groupIds.length === 0) return [];
  return await getDatabase()
    .select({
      code: gameTable.code,
      groupId: gameTable.groupId,
      status: gameTable.status,
      createdAt: gameTable.createdAt,
      finishedAt: gameTable.finishedAt,
    })
    .from(gameTable)
    .where(and(inArray(gameTable.groupId, [...groupIds]), isNull(gameTable.closedAt)));
}

export async function listFinishedGroupSnapshots(groupId: string): Promise<SnapshotRow[]> {
  const rows = await getDatabase()
    .select({
      code: gameTable.code,
      settings: gameTable.settings,
      snapshot: gameTable.snapshot,
      finishedAt: gameTable.finishedAt,
    })
    .from(gameTable)
    .where(and(eq(gameTable.groupId, groupId), eq(gameTable.status, 'finished')))
    .orderBy(desc(gameTable.finishedAt));
  return rows.map((row) => ({ ...row, settings: parseSettings(row.settings) }));
}

export async function listGroupSeats(codes: readonly string[]): Promise<GroupSeatRow[]> {
  if (codes.length === 0) return [];
  return await getDatabase()
    .select({
      gameCode: seatTable.gameCode,
      seatIndex: seatTable.seatIndex,
      kind: seatTable.kind,
      playerId: seatTable.playerId,
      nickname: seatTable.nickname,
      botLevel: seatTable.botLevel,
      colour: seatTable.colour,
    })
    .from(seatTable)
    .where(inArray(seatTable.gameCode, [...codes]));
}

export interface TableOfGame {
  readonly status: typeof gameTable.$inferSelect.status;
  readonly groupId: string | null;
  readonly seats: readonly GroupSeatRow[];
}

export async function findTableOfGame(code: string): Promise<TableOfGame | null> {
  const [game] = await getDatabase()
    .select({ status: gameTable.status, groupId: gameTable.groupId })
    .from(gameTable)
    .where(and(eq(gameTable.code, code), isNull(gameTable.closedAt)))
    .limit(1);
  if (game === undefined) return null;
  return { ...game, seats: await listGroupSeats([code]) };
}

// @FollowsBlueprint repository-owned-transaction-losing-a-race-quietly
export async function didInsertGroup(group: GroupToCreate): Promise<boolean> {
  return await getDatabase().transaction(async (executor) => {
    if (group.gameCode !== null) {
      const claimed = await executor
        .update(gameTable)
        .set({ groupId: group.id })
        .where(and(eq(gameTable.code, group.gameCode), isNull(gameTable.groupId)))
        .returning({ code: gameTable.code });
      if (claimed.length === 0) return false;
    }
    await executor
      .insert(friendGroupTable)
      .values({ id: group.id, name: group.name, createdAt: group.createdAt });
    await executor
      .insert(friendGroupMemberTable)
      .values(
        group.memberIds.map((playerId) => ({
          groupId: group.id,
          playerId,
          joinedAt: group.createdAt,
        })),
      )
      .onConflictDoNothing();
    return true;
  });
}

export async function deleteMembership(groupId: string, playerId: string): Promise<void> {
  await getDatabase()
    .delete(friendGroupMemberTable)
    .where(
      and(
        eq(friendGroupMemberTable.groupId, groupId),
        eq(friendGroupMemberTable.playerId, playerId),
      ),
    );
}
