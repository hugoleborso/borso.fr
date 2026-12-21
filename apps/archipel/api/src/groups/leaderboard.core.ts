import type { BotLevel, Mode, PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { GroupGameResult, GroupMember, LeaderboardRow } from './groups.types';

export interface ResultSeat {
  readonly seatIndex: SeatIndex;
  readonly playerId: string | null;
  readonly nickname: string;
  readonly botLevel: BotLevel | null;
  readonly colour: PlayerColour;
}

export interface FinishedGroupGame {
  readonly code: string;
  readonly mode: Mode;
  readonly finishedAt: Date | null;
  readonly winner: SeatIndex | null;
  readonly points: readonly number[];
  readonly seats: readonly ResultSeat[];
}

interface Tally {
  readonly gamesPlayed: number;
  readonly wins: number;
  readonly totalPoints: number;
}

const NO_GAMES: Tally = { gamesPlayed: 0, wins: 0, totalPoints: 0 };

function tallyMember(playerId: string, games: readonly FinishedGroupGame[]): Tally {
  return games.reduce<Tally>((tally, game) => {
    const seat = game.seats.find((candidate) => candidate.playerId === playerId);
    if (seat === undefined) return tally;
    return {
      gamesPlayed: tally.gamesPlayed + 1,
      wins: tally.wins + (game.winner === seat.seatIndex ? 1 : 0),
      totalPoints: tally.totalPoints + (game.points[seat.seatIndex] ?? 0),
    };
  }, NO_GAMES);
}

function divide(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

// @FollowsBlueprint core-shared-ranking
export function compareStandings(
  left: Pick<LeaderboardRow, 'wins' | 'totalPoints' | 'gamesPlayed' | 'nickname'>,
  right: Pick<LeaderboardRow, 'wins' | 'totalPoints' | 'gamesPlayed' | 'nickname'>,
): number {
  return (
    right.wins - left.wins ||
    right.totalPoints - left.totalPoints ||
    left.gamesPlayed - right.gamesPlayed ||
    left.nickname.localeCompare(right.nickname)
  );
}

export function rankLeaderboard(
  members: readonly GroupMember[],
  games: readonly FinishedGroupGame[],
): LeaderboardRow[] {
  return members
    .map((member) => {
      const tally = tallyMember(member.playerId, games);
      return {
        rank: 0,
        playerId: member.playerId,
        nickname: member.nickname,
        colour: member.colour,
        isYou: member.isYou,
        ...tally,
        winRate: divide(tally.wins, tally.gamesPlayed),
        averagePoints: divide(tally.totalPoints, tally.gamesPlayed),
      };
    })
    .toSorted(compareStandings)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

function readEndTime(game: FinishedGroupGame): number {
  return game.finishedAt?.getTime() ?? 0;
}

export function describeGroupGames(games: readonly FinishedGroupGame[]): GroupGameResult[] {
  return games
    .toSorted((left, right) => readEndTime(right) - readEndTime(left))
    .map((game) => {
      const seat = game.seats.find((candidate) => candidate.seatIndex === game.winner);
      return {
        code: game.code,
        mode: game.mode,
        finishedAt: game.finishedAt?.toISOString() ?? null,
        winner:
          seat === undefined
            ? null
            : {
                nickname: seat.nickname,
                botLevel: seat.botLevel,
                colour: seat.colour,
                points: game.points[seat.seatIndex] ?? 0,
              },
      };
    });
}
