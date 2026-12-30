import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';
import type {
  GroupGameResult,
  GroupMember,
  LeaderboardAnswer,
  LeaderboardRow,
} from '@site/lib/groups/groups.queries';

export type GroupTab = 'leaderboard' | 'games';

// @FollowsBlueprint core-form-schema
export function readGroupName(form: FormData): string {
  const name = form.get('name');
  return typeof name === 'string' ? name.trim().slice(0, MAXIMUM_GROUP_NAME_LENGTH) : '';
}

interface ScreenRead<Data> extends QueryRead<Data> {
  readonly isLoadingError: boolean;
}

export interface GroupsScreenFacts {
  readonly groups: QueryRead<readonly unknown[]>;
  readonly player: unknown;
  readonly isCreating: boolean;
}

export interface GroupsScreenView {
  readonly canCreate: boolean;
  readonly isFormShown: boolean;
  readonly emptyNoteKey: 'list.empty' | 'list.emptyWithoutSession' | null;
}

// @FollowsBlueprint core-view-projection
export function describeGroupsScreen(facts: GroupsScreenFacts): GroupsScreenView {
  const canCreate = facts.player !== undefined && facts.player !== null;
  const emptyNoteKey = canCreate ? 'list.empty' : 'list.emptyWithoutSession';
  return {
    canCreate,
    isFormShown: canCreate && facts.isCreating,
    emptyNoteKey: facts.groups.data?.length === 0 ? emptyNoteKey : null,
  };
}

export interface GroupScreenFacts {
  readonly group: ScreenRead<{ readonly members: readonly GroupMember[] }>;
  readonly leaderboard: ScreenRead<LeaderboardAnswer>;
  readonly tab: GroupTab;
  readonly isShowingMembers: boolean;
}

export interface GroupScreenView {
  readonly isFailureShown: boolean;
  readonly ranking: readonly LeaderboardRow[] | null;
  readonly games: readonly GroupGameResult[];
  readonly isNoGameNoted: boolean;
  readonly sheetMembers: readonly GroupMember[] | null;
}

export function describeGroupScreen(facts: GroupScreenFacts): GroupScreenView {
  const { group, leaderboard } = facts;
  const isRanking = facts.tab === 'leaderboard';
  const games = isRanking ? [] : (leaderboard.data?.games ?? []);
  return {
    isFailureShown: group.isLoadingError || leaderboard.isLoadingError,
    ranking: isRanking ? (leaderboard.data?.rows ?? null) : null,
    games,
    isNoGameNoted: !isRanking && hasRead(leaderboard) && games.length === 0,
    sheetMembers: facts.isShowingMembers ? (group.data?.members ?? null) : null,
  };
}
