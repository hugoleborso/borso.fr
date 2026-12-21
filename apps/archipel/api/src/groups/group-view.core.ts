import type { PlayerColour } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import type { GroupLiveGame, GroupMember, GroupSummary } from './groups.types';

export interface GroupRow {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
}

export interface MembershipRow {
  readonly groupId: string;
  readonly playerId: string;
}

export interface MemberProfile {
  readonly id: string;
  readonly name: string;
  readonly colour: PlayerColour | null;
}

export interface GroupGameRow {
  readonly code: string;
  readonly groupId: string | null;
  readonly status: GameStatus;
  readonly createdAt: Date;
  readonly finishedAt: Date | null;
}

export interface GroupReads {
  readonly groups: readonly GroupRow[];
  readonly memberships: readonly MembershipRow[];
  readonly profiles: readonly MemberProfile[];
  readonly games: readonly GroupGameRow[];
}

// @FollowsBlueprint core-projection
export function listGroupMembers(
  groupId: string,
  memberships: readonly MembershipRow[],
  profiles: readonly MemberProfile[],
  viewerId: string,
): GroupMember[] {
  const profileOf = new Map(profiles.map((profile) => [profile.id, profile]));
  return memberships
    .filter((membership) => membership.groupId === groupId)
    .map((membership) => {
      const profile = profileOf.get(membership.playerId);
      return {
        playerId: membership.playerId,
        nickname: profile?.name ?? '',
        colour: profile?.colour ?? null,
        isYou: membership.playerId === viewerId,
      };
    })
    .toSorted((left, right) => left.nickname.localeCompare(right.nickname));
}

function isLive(game: GroupGameRow): game is GroupGameRow & { status: GroupLiveGame['status'] } {
  return game.status !== 'finished';
}

export function selectLiveGame(games: readonly GroupGameRow[]): GroupLiveGame | null {
  const newest = games
    .filter(isLive)
    .toSorted((left, right) => right.createdAt.getTime() - left.createdAt.getTime())[0];
  return newest === undefined
    ? null
    : { code: newest.code, status: newest.status, startedAt: newest.createdAt.toISOString() };
}

function readLastPlayedAt(finished: readonly GroupGameRow[]): string | null {
  const moments = finished.flatMap((game) =>
    game.finishedAt === null ? [] : [game.finishedAt.getTime()],
  );
  return moments.length === 0 ? null : new Date(Math.max(...moments)).toISOString();
}

export function buildGroupSummary(
  group: GroupRow,
  reads: GroupReads,
  viewerId: string,
): GroupSummary {
  const games = reads.games.filter((game) => game.groupId === group.id);
  const finished = games.filter((game) => game.status === 'finished');
  return {
    id: group.id,
    name: group.name,
    createdAt: group.createdAt.toISOString(),
    members: listGroupMembers(group.id, reads.memberships, reads.profiles, viewerId),
    gamesPlayed: finished.length,
    lastPlayedAt: readLastPlayedAt(finished),
    liveGame: selectLiveGame(games),
  };
}

export function buildGroupSummaries(reads: GroupReads, viewerId: string): GroupSummary[] {
  return reads.groups
    .map((group) => buildGroupSummary(group, reads, viewerId))
    .toSorted((left, right) =>
      (right.lastPlayedAt ?? right.createdAt).localeCompare(left.lastPlayedAt ?? left.createdAt),
    );
}
