import type { BotLevel } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import type { GroupMember } from './groups.types';
import {
  compareStandings,
  describeGroupGames,
  type FinishedGroupGame,
  rankLeaderboard,
} from './leaderboard.core';

function member(playerId: string, nickname: string, isYou = false): GroupMember {
  return { playerId, nickname, colour: null, isYou };
}

function game(
  code: string,
  day: number,
  winner: number | null,
  points: number[],
  players: (string | null)[],
  botLevel: BotLevel | null = null,
): FinishedGroupGame {
  return {
    code,
    mode: 'classic',
    finishedAt: new Date(Date.UTC(2026, 11, day)),
    winner,
    points,
    seats: players.map((playerId, seatIndex) => ({
      seatIndex,
      playerId,
      nickname: playerId ?? '',
      botLevel: playerId === null ? botLevel : null,
      colour: 'red',
    })),
  };
}

const MEMBERS = [member('ada', 'Ada', true), member('bob', 'Bob'), member('cleo', 'Cleo')];
const GAMES = [
  game('G1', 10, 0, [10, 6, 4], ['ada', 'bob', null]),
  game('G2', 12, 1, [7, 10], ['ada', 'bob']),
  game('G3', 14, 1, [3, 10], ['ada', 'bob']),
];

// @FollowsBlueprint test-pure-unit
describe('the leaderboard of a group', () => {
  it('ranks the members by wins, then points, from the finished games only', () => {
    const rows = rankLeaderboard(MEMBERS, GAMES);
    expect(rows.map((row) => [row.rank, row.nickname, row.wins, row.totalPoints])).toStrictEqual([
      [1, 'Bob', 2, 26],
      [2, 'Ada', 1, 20],
      [3, 'Cleo', 0, 0],
    ]);
  });

  it('counts the games each member sat in, their win rate and their average points', () => {
    const [bob, ada, cleo] = rankLeaderboard(MEMBERS, GAMES);
    expect(bob).toMatchObject({ gamesPlayed: 3, isYou: false });
    expect(bob?.winRate).toBeCloseTo(2 / 3);
    expect(bob?.averagePoints).toBeCloseTo(26 / 3);
    expect(ada).toMatchObject({ isYou: true, playerId: 'ada' });
    expect(cleo).toMatchObject({ gamesPlayed: 0, winRate: 0, averagePoints: 0 });
  });

  it('breaks a tie on wins and points by fewer games, then by name', () => {
    const tied = { wins: 1, totalPoints: 10 };
    expect(
      compareStandings(
        { ...tied, gamesPlayed: 1, nickname: 'Zoe' },
        { ...tied, gamesPlayed: 2, nickname: 'Ada' },
      ),
    ).toBeLessThan(0);
    expect(
      compareStandings(
        { ...tied, gamesPlayed: 1, nickname: 'Ada' },
        { ...tied, gamesPlayed: 1, nickname: 'Bob' },
      ),
    ).toBeLessThan(0);
    expect(
      compareStandings(
        { ...tied, gamesPlayed: 1, nickname: 'Ada' },
        { ...tied, wins: 2, gamesPlayed: 1, nickname: 'Bob' },
      ),
    ).toBeGreaterThan(0);
  });

  it('counts no points for a seat the final score does not reach', () => {
    const [row] = rankLeaderboard([member('ada', 'Ada')], [game('G4', 1, null, [], ['ada'])]);
    expect(row).toMatchObject({ gamesPlayed: 1, wins: 0, totalPoints: 0 });
  });

  it('lists the group games newest first with the winner of each', () => {
    const described = describeGroupGames([
      ...GAMES,
      { ...game('G0', 1, null, [], []), finishedAt: null },
    ]);
    expect(described.map((entry) => entry.code)).toStrictEqual(['G3', 'G2', 'G1', 'G0']);
    expect(described[0]).toStrictEqual({
      code: 'G3',
      mode: 'classic',
      finishedAt: new Date(Date.UTC(2026, 11, 14)).toISOString(),
      winner: { nickname: 'bob', botLevel: null, colour: 'red', points: 10 },
    });
    expect(described[3]).toMatchObject({ finishedAt: null, winner: null });
  });

  it('names the level of a bot that won, so the list can call it as the summary does', () => {
    const [described] = describeGroupGames([game('G6', 1, 1, [4, 10], ['ada', null], 'solid')]);
    expect(described?.winner).toMatchObject({ nickname: '', botLevel: 'solid', points: 10 });
  });

  it('gives a winner no points the final score lacks', () => {
    const [described] = describeGroupGames([game('G5', 1, 0, [], ['ada'])]);
    expect(described?.winner?.points).toBe(0);
  });
});
