import { randomUUID } from 'node:crypto';
import type { SeatedAnswer } from '../games/game-answer.core';
import { normalizeJoinCode } from '@domain/join-code.core';
import { createGame } from '../games/lobby.service';
import { identifySeatHolder } from '../games/games.service';
import { GameError } from '../helpers/errors/game-error.types';
import { broadcastGroup } from '../realtime/realtime.service';
import { readFinalScore } from '../history/history-entry.core';
import { chooseGroupGameSettings } from './group-game.core';
import { buildGroupSummaries, listGroupMembers } from './group-view.core';
import type { CreateGroupInput } from './groups.schema';
import {
  deleteMembership,
  findTableOfGame,
  didInsertGroup,
  isGroupMember,
  listFinishedGroupSnapshots,
  listGroupGames,
  listGroupIdsOf,
  listGroupSeats,
  listGroups,
  listMemberships,
  listProfiles,
} from './groups.repository';
import type { GroupSummary, LeaderboardAnswer } from './groups.types';
import { describeGroupGames, type FinishedGroupGame, rankLeaderboard } from './leaderboard.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

async function readSummaries(
  groupIds: readonly string[],
  viewerId: string,
): Promise<GroupSummary[]> {
  const [groups, memberships, games] = await Promise.all([
    listGroups(groupIds),
    listMemberships(groupIds),
    listGroupGames(groupIds),
  ]);
  addWideEventFields({
    'group.listed': groups.length,
    'group.members': memberships.length,
    'group.games': games.length,
  });
  const profiles = await listProfiles(memberships.map((membership) => membership.playerId));
  return buildGroupSummaries({ groups, memberships, profiles, games }, viewerId);
}

async function requireMembership(groupId: string, playerId: string): Promise<void> {
  addWideEventFields({ 'group.id': groupId });
  const [group] = await listGroups([groupId]);
  if (group === undefined) throw new GameError('group-not-found');
  if (!(await isGroupMember(groupId, playerId))) throw new GameError('not-a-member');
}

export async function isReaderInGroup(
  groupId: string | null,
  readerId: string | null,
): Promise<boolean> {
  if (groupId === null || readerId === null) return false;
  return await isGroupMember(groupId, readerId);
}

// @FollowsBlueprint service-read-model
export async function listMyGroups(playerId: string | null): Promise<GroupSummary[]> {
  if (playerId === null) return [];
  return await readSummaries(await listGroupIdsOf(playerId), playerId);
}

export async function readGroup(groupId: string, playerId: string): Promise<GroupSummary> {
  await requireMembership(groupId, playerId);
  const [summary] = await readSummaries([groupId], playerId);
  if (summary === undefined) throw new GameError('group-not-found');
  return summary;
}

interface TableMembers {
  readonly ids: string[];
  readonly code: string;
  readonly groupId: string | null;
}

async function getTableMembers(code: string, playerId: string): Promise<TableMembers> {
  const table = await findTableOfGame(normalizeJoinCode(code));
  if (table === null) throw new GameError('game-not-found');
  const humans = table.seats.flatMap((seat) => (seat.playerId === null ? [] : [seat.playerId]));
  if (!humans.includes(playerId)) throw new GameError('not-a-player');
  if (table.status !== 'finished') throw new GameError('not-finished');
  return { ids: humans, code: normalizeJoinCode(code), groupId: table.groupId };
}

async function readGroupOfTable(table: TableMembers | null): Promise<string> {
  const groupId = table === null ? null : ((await findTableOfGame(table.code))?.groupId ?? null);
  if (groupId === null) throw new GameError('group-not-found');
  return groupId;
}

// @FollowsBlueprint service-orchestration
export async function createGroup(
  playerId: string,
  input: CreateGroupInput,
  now: Date,
): Promise<GroupSummary> {
  const table =
    input.fromGame === undefined ? null : await getTableMembers(input.fromGame, playerId);
  const id = randomUUID();
  const existing = table?.groupId ?? null;
  const isCreated =
    existing === null &&
    (await didInsertGroup({
      id,
      name: input.name,
      createdAt: now,
      memberIds: [...new Set([playerId, ...(table?.ids ?? [])])],
      gameCode: table?.code ?? null,
    }));
  const groupId = isCreated ? id : (existing ?? (await readGroupOfTable(table)));
  addWideEventFields({ 'group.id': groupId, 'group.is_created': isCreated });
  if (isCreated && table !== null) await broadcastGroup(table.code, id);
  const [summary] = await readSummaries([groupId], playerId);
  if (summary === undefined) throw new GameError('group-not-found');
  return summary;
}

async function readFinishedGames(groupId: string): Promise<FinishedGroupGame[]> {
  const snapshots = await listFinishedGroupSnapshots(groupId);
  const seats = await listGroupSeats(snapshots.map((game) => game.code));
  return snapshots.map((game) => {
    const score = readFinalScore({ status: 'finished', snapshot: game.snapshot });
    return {
      code: game.code,
      mode: game.settings.mode,
      finishedAt: game.finishedAt,
      winner: score?.winner ?? null,
      points: score?.points ?? [],
      seats: seats.filter((seat) => seat.gameCode === game.code),
    };
  });
}

export async function readLeaderboard(
  groupId: string,
  playerId: string,
): Promise<LeaderboardAnswer> {
  await requireMembership(groupId, playerId);
  const [memberships, games] = await Promise.all([
    listMemberships([groupId]),
    readFinishedGames(groupId),
  ]);
  addWideEventFields({ 'group.members': memberships.length, 'group.games': games.length });
  const profiles = await listProfiles(memberships.map((membership) => membership.playerId));
  const members = listGroupMembers(groupId, memberships, profiles, playerId);
  return { rows: rankLeaderboard(members, games), games: describeGroupGames(games) };
}

export interface GroupGameStart {
  readonly answer: SeatedAnswer;
  readonly cookies: readonly string[];
}

export async function startGroupGame(
  groupId: string,
  playerId: string,
  requestHeaders: Headers,
  now: Date,
): Promise<GroupGameStart> {
  await requireMembership(groupId, playerId);
  const [memberships, snapshots, profiles] = await Promise.all([
    listMemberships([groupId]),
    listFinishedGroupSnapshots(groupId),
    listProfiles([playerId]),
  ]);
  const nickname = profiles[0]?.name ?? '';
  const holder = await identifySeatHolder(playerId, requestHeaders, nickname, now);
  const settings = chooseGroupGameSettings(snapshots[0]?.settings ?? null, memberships.length);
  const answer = await createGame({ nickname, settings, bots: [] }, now, holder, groupId);
  return { answer, cookies: holder.cookies };
}

export async function leaveGroup(groupId: string, playerId: string): Promise<void> {
  await requireMembership(groupId, playerId);
  await deleteMembership(groupId, playerId);
}
