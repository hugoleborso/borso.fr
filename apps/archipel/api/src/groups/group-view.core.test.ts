import { describe, expect, it } from 'vitest';
import {
  buildGroupSummaries,
  buildGroupSummary,
  type GroupGameRow,
  type GroupReads,
  listGroupMembers,
  selectLiveGame,
} from './group-view.core';

const DAY = (day: number) => new Date(Date.UTC(2026, 11, day));

function gameRow(overrides: Partial<GroupGameRow>): GroupGameRow {
  return {
    code: 'G1',
    groupId: 'g1',
    status: 'finished',
    createdAt: DAY(1),
    finishedAt: DAY(1),
    ...overrides,
  };
}

const READS: GroupReads = {
  groups: [
    { id: 'g1', name: 'Les Bâtisseurs', createdAt: DAY(1) },
    { id: 'g2', name: 'Famille', createdAt: DAY(5) },
  ],
  memberships: [
    { groupId: 'g1', playerId: 'bob' },
    { groupId: 'g1', playerId: 'ada' },
    { groupId: 'g2', playerId: 'ada' },
    { groupId: 'g2', playerId: 'ghost' },
  ],
  profiles: [
    { id: 'ada', name: 'Ada', colour: 'red' },
    { id: 'bob', name: 'Bob', colour: null },
  ],
  games: [
    gameRow({ code: 'G1', finishedAt: DAY(3) }),
    gameRow({ code: 'G2', finishedAt: DAY(9) }),
    gameRow({ code: 'G3', status: 'lobby', createdAt: DAY(10), finishedAt: null }),
    gameRow({ code: 'G4', groupId: 'g2', status: 'live', createdAt: DAY(6), finishedAt: null }),
  ],
};

// @FollowsBlueprint test-pure-unit
describe('a group as its members see it', () => {
  it('lists the members by nickname and marks the reader', () => {
    expect(listGroupMembers('g1', READS.memberships, READS.profiles, 'ada')).toStrictEqual([
      { playerId: 'ada', nickname: 'Ada', colour: 'red', isYou: true },
      { playerId: 'bob', nickname: 'Bob', colour: null, isYou: false },
    ]);
  });

  it('keeps a member whose profile is gone, without a name or a colour', () => {
    const members = listGroupMembers('g2', READS.memberships, READS.profiles, 'ada');
    expect(members[0]).toStrictEqual({
      playerId: 'ghost',
      nickname: '',
      colour: null,
      isYou: false,
    });
  });

  it('counts the finished games, the last one played and the game still open', () => {
    const [group] = READS.groups;
    if (group === undefined) throw new Error('fixture');
    expect(buildGroupSummary(group, READS, 'ada')).toMatchObject({
      id: 'g1',
      name: 'Les Bâtisseurs',
      createdAt: DAY(1).toISOString(),
      gamesPlayed: 2,
      lastPlayedAt: DAY(9).toISOString(),
      liveGame: { code: 'G3', status: 'lobby', startedAt: DAY(10).toISOString() },
    });
  });

  it('shows the newest open game when several are open, and none when all are finished', () => {
    const open = [
      gameRow({ code: 'OLD', status: 'live', createdAt: DAY(2) }),
      gameRow({ code: 'NEW', status: 'lobby', createdAt: DAY(4) }),
    ];
    expect(selectLiveGame(open)?.code).toBe('NEW');
    expect(selectLiveGame([gameRow({})])).toBeNull();
  });

  it('sorts the groups by their last game, a group never played by its creation', () => {
    const summaries = buildGroupSummaries(READS, 'ada');
    expect(summaries.map((summary) => [summary.id, summary.lastPlayedAt])).toStrictEqual([
      ['g1', DAY(9).toISOString()],
      ['g2', null],
    ]);
    const fresh = buildGroupSummaries({ ...READS, games: [] }, 'ada');
    expect(fresh.map((summary) => summary.id)).toStrictEqual(['g2', 'g1']);
  });

  it('ignores a finished game without an end moment for the last game played', () => {
    const reads = { ...READS, games: [gameRow({ finishedAt: null })] };
    expect(
      buildGroupSummaries(reads, 'ada').find((summary) => summary.id === 'g1')?.gamesPlayed,
    ).toBe(1);
    expect(
      buildGroupSummaries(reads, 'ada').every((summary) => summary.lastPlayedAt === null),
    ).toBe(true);
  });
});
