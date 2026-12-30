import { describe, expect, it } from 'vitest';
import { MAXIMUM_GROUP_NAME_LENGTH } from '@domain/group.types';
import type { LeaderboardAnswer } from '@site/lib/groups/groups.queries';
import { describeGroupScreen, describeGroupsScreen, readGroupName } from './group-view.core';

function formWith(name: string | null): FormData {
  const form = new FormData();
  if (name !== null) form.set('name', name);
  return form;
}

// @FollowsBlueprint test-pure-unit
describe('the name a group form sends', () => {
  it('trims the name and keeps it within the limit', () => {
    expect(readGroupName(formWith('  Les cousins  '))).toBe('Les cousins');
    expect(readGroupName(formWith('x'.repeat(60)))).toHaveLength(MAXIMUM_GROUP_NAME_LENGTH);
  });

  it('reads an absent name as empty', () => {
    expect(readGroupName(formWith(null))).toBe('');
  });
});

const UNREAD = { data: undefined, isLoadingError: false } as const;
const FAILED = { data: undefined, isLoadingError: true } as const;

function read<Data>(data: Data) {
  return { data, isLoadingError: false };
}

describe('what the list of groups shows', () => {
  const PLAYER = { isGuest: false };

  it('tells an empty list apart by whether the player can make a group', () => {
    const facts = { groups: read([]), isCreating: false };
    expect(describeGroupsScreen({ ...facts, player: PLAYER })).toStrictEqual({
      canCreate: true,
      isFormShown: false,
      emptyNoteKey: 'list.empty',
    });
    expect(describeGroupsScreen({ ...facts, player: null }).emptyNoteKey).toBe(
      'list.emptyWithoutSession',
    );
  });

  it('says nothing is empty before the list is read, nor once it holds a group', () => {
    const facts = { player: PLAYER, isCreating: false };
    expect(describeGroupsScreen({ ...facts, groups: UNREAD }).emptyNoteKey).toBeNull();
    expect(
      describeGroupsScreen({ ...facts, groups: read([{ id: 'g1' }]) }).emptyNoteKey,
    ).toBeNull();
  });

  it('opens the form only for a known player', () => {
    const facts = { groups: UNREAD, isCreating: true };
    const isFormShownTo = (player: unknown) =>
      describeGroupsScreen({ ...facts, player }).isFormShown;
    expect([PLAYER, null, undefined].map(isFormShownTo)).toStrictEqual([true, false, false]);
  });
});

describe('what a group shows', () => {
  const MEMBERS = [{ playerId: 'p1', nickname: 'Ada', colour: 'red', isYou: true }] as const;
  const ROWS: LeaderboardAnswer['rows'] = [
    {
      ...MEMBERS[0],
      rank: 1,
      gamesPlayed: 1,
      wins: 1,
      winRate: 1,
      totalPoints: 10,
      averagePoints: 10,
    },
  ];
  const GAMES: LeaderboardAnswer['games'] = [
    { code: 'KX7PQ', mode: 'classic', finishedAt: '2026-12-20T21:52:00.000Z', winner: null },
  ];
  const FACTS = {
    group: read({ members: MEMBERS }),
    leaderboard: read({ rows: ROWS, games: GAMES }),
    tab: 'leaderboard',
    isShowingMembers: false,
  } as const;

  it('shows the ranking on its tab, and no game', () => {
    expect(describeGroupScreen(FACTS)).toStrictEqual({
      isFailureShown: false,
      ranking: ROWS,
      games: [],
      isNoGameNoted: false,
      sheetMembers: null,
    });
  });

  it('shows the games on theirs, and no ranking', () => {
    const view = describeGroupScreen({ ...FACTS, tab: 'games' });
    expect(view).toMatchObject({ ranking: null, games: GAMES, isNoGameNoted: false });
  });

  it('notes that no game was played once the games are read', () => {
    const none = { ...FACTS, tab: 'games', leaderboard: read({ rows: ROWS, games: [] }) } as const;
    expect(describeGroupScreen(none).isNoGameNoted).toBe(true);
    expect(describeGroupScreen({ ...none, tab: 'leaderboard' }).isNoGameNoted).toBe(false);
    expect(describeGroupScreen({ ...none, leaderboard: UNREAD })).toMatchObject({
      games: [],
      isNoGameNoted: false,
    });
  });

  it('has no ranking to show before it is read', () => {
    expect(describeGroupScreen({ ...FACTS, leaderboard: UNREAD }).ranking).toBeNull();
  });

  it('says so when either half could not be read', () => {
    expect(describeGroupScreen({ ...FACTS, group: FAILED }).isFailureShown).toBe(true);
    expect(describeGroupScreen({ ...FACTS, leaderboard: FAILED }).isFailureShown).toBe(true);
  });

  it('opens the members once they are read', () => {
    const asked = { ...FACTS, isShowingMembers: true };
    expect(describeGroupScreen(asked).sheetMembers).toBe(MEMBERS);
    expect(describeGroupScreen({ ...asked, group: UNREAD }).sheetMembers).toBeNull();
  });
});
