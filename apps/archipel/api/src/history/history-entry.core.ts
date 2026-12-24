import type {
  BotLevel,
  GameSettings,
  PlayerColour,
  SeatIndex,
  SeatKind,
} from '@domain/game-settings.types';
import type { GameState, GameStatus } from '@domain/game-state.types';
import { countVictoryPoints } from '@domain/rules/victory.core';
import { z } from 'zod';
import type { HistoryEntry, HistorySeat } from './history.types';

export interface PlayedSeat {
  readonly gameCode: string;
  readonly seatIndex: SeatIndex;
  readonly playedAt: Date;
}

export interface PlayedGame {
  readonly code: string;
  readonly status: GameStatus;
  readonly settings: GameSettings;
  readonly snapshot: string;
  readonly groupId: string | null;
  readonly createdAt: Date;
  readonly finishedAt: Date | null;
}

export interface TableSeat {
  readonly gameCode: string;
  readonly seatIndex: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
}

type StoredState = Omit<GameState, 'declinedTerms'> & Partial<Pick<GameState, 'declinedTerms'>>;

const snapshotSchema = z.custom<StoredState>(
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    Array.isArray(Reflect.get(value, 'seats')) &&
    'winner' in value,
);

// @FollowsBlueprint core-projection
export function readSnapshot(snapshot: string): GameState {
  const storedState: unknown = JSON.parse(snapshot);
  const { declinedTerms = [], ...state } = snapshotSchema.parse(storedState);
  return { ...state, declinedTerms };
}

export interface FinalScore {
  readonly winner: SeatIndex | null;
  readonly points: readonly number[];
}

export function readFinalScore(game: Pick<PlayedGame, 'status' | 'snapshot'>): FinalScore | null {
  if (game.status !== 'finished') return null;
  const state = readSnapshot(game.snapshot);
  return {
    winner: state.winner,
    points: state.seats.map((seat) => countVictoryPoints(state, seat.seat)),
  };
}

export function describeTable(
  seats: readonly TableSeat[],
  code: string,
  score: FinalScore | null,
): HistorySeat[] {
  return seats
    .filter((seat) => seat.gameCode === code)
    .toSorted((left, right) => left.seatIndex - right.seatIndex)
    .map((seat) => ({
      seat: seat.seatIndex,
      kind: seat.kind,
      nickname: seat.nickname,
      colour: seat.colour,
      botLevel: seat.botLevel,
      points: score?.points[seat.seatIndex] ?? null,
    }));
}

function describeEntry(
  played: PlayedSeat,
  game: PlayedGame,
  seats: readonly TableSeat[],
): HistoryEntry {
  const score = readFinalScore(game);
  return {
    code: game.code,
    status: game.status,
    mode: game.settings.mode,
    expansions: game.settings.expansions,
    pointTarget: game.settings.pointTarget,
    startedAt: game.createdAt.toISOString(),
    finishedAt: game.finishedAt?.toISOString() ?? null,
    groupId: game.groupId,
    ownSeat: played.seatIndex,
    seats: describeTable(seats, game.code, score),
    winner: score?.winner ?? null,
  };
}

export function buildHistoryEntries(
  played: readonly PlayedSeat[],
  games: readonly PlayedGame[],
  seats: readonly TableSeat[],
): HistoryEntry[] {
  const gameOfCode = new Map(games.map((game) => [game.code, game]));
  return played.flatMap((seat) => {
    const game = gameOfCode.get(seat.gameCode);
    return game === undefined ? [] : [describeEntry(seat, game, seats)];
  });
}
