import type { ActionRecord, Refusal } from '@domain/action.types';
import {
  type GameSettings,
  type BotLevel,
  type BotStyle,
  type PlayerColour,
  type SeatIndex,
  type SeatKind,
} from '@domain/game-settings.types';
import type { GameState, GameStatus, SeatController } from '@domain/game-state.types';
import type { AbsenceSummary, TableSeat } from '@domain/views/live-message.types';
import { buildLogView } from '@domain/views/record-view.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView, Viewer } from '@domain/views/seat-view.types';
import { reduceAll } from '@domain/reduce.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import type { GameErrorCode } from '../helpers/errors/game-error.types';
import { readSnapshot } from '../history/history-entry.core';

export interface StoredSeat {
  readonly seatIndex: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
  readonly botStyle: BotStyle | null;
  readonly readyAt: Date | null;
}

export interface StoredGame {
  readonly code: string;
  readonly status: GameStatus;
  readonly revision: number;
  readonly snapshot: string;
  readonly hostSeat: SeatIndex;
  readonly settings: GameSettings;
  readonly rematchCode: string | null;
  readonly groupId: string | null;
}

export interface LoadedGame {
  readonly game: StoredGame;
  readonly records: readonly ActionRecord[];
  readonly state: GameState;
}

export interface GameAnswer {
  readonly code: string;
  readonly status: GameStatus;
  readonly hostSeat: SeatIndex;
  readonly rematchCode: string | null;
  readonly groupId: string | null;
  readonly table: readonly TableSeat[];
  readonly view: SeatView;
  readonly log: readonly ActionRecord[];
  readonly absence: AbsenceSummary | null;
}

export interface SeatedAnswer extends GameAnswer {
  readonly seatToken: string | null;
}

export interface RefusedAnswer extends GameAnswer {
  readonly refused: Refusal;
}

export interface AnswerInput {
  readonly code: string;
  readonly status: GameStatus;
  readonly hostSeat: SeatIndex;
  readonly rematchCode: string | null;
  readonly groupId: string | null;
  readonly seats: readonly StoredSeat[];
  readonly state: GameState;
  readonly records: readonly ActionRecord[];
  readonly absence: AbsenceSummary | null;
  readonly viewer: Viewer;
  readonly connectedSeats: readonly SeatIndex[];
}

export interface BotSeatChoice {
  readonly seat: SeatIndex;
  readonly level: BotLevel;
  readonly style: BotStyle;
}

// @FollowsBlueprint core-projection
export function buildTable(seats: readonly StoredSeat[]): TableSeat[] {
  return seats.map((stored) => ({
    seat: stored.seatIndex,
    kind: stored.kind,
    nickname: stored.nickname,
    colour: stored.colour,
    bot:
      stored.botLevel === null || stored.botStyle === null
        ? null
        : { level: stored.botLevel, style: stored.botStyle },
    isReady: stored.readyAt !== null,
  }));
}

function controllerOf(entry: TableSeat): SeatController {
  return entry.bot === null ? { kind: 'human' } : { kind: 'bot', profile: entry.bot };
}

export function buildRoster(table: readonly TableSeat[], seatCount: number): SeatController[] {
  const roster: SeatController[] = [];
  for (let seat = 0; seat < seatCount; seat += 1) {
    const entry = table.find((candidate) => candidate.seat === seat);
    if (entry === undefined) return roster;
    roster.push(controllerOf(entry));
  }
  return roster;
}

export function buildGameAnswer(input: AnswerInput): GameAnswer {
  return {
    code: input.code,
    status: input.status,
    hostSeat: input.hostSeat,
    rematchCode: input.rematchCode,
    groupId: input.groupId,
    table: buildTable(input.seats),
    view: buildSeatView(input.state, input.viewer, input.connectedSeats),
    log: buildLogView(input.records, input.viewer),
    absence: input.absence,
  };
}

export function restoreState(game: StoredGame, records: readonly ActionRecord[]): GameState {
  const stored = readSnapshot(game.snapshot);
  return stored.revision === game.revision
    ? stored
    : reduceAll(createInitialState(game.settings), records);
}

export function findOpenSeat(seats: readonly StoredSeat[], seatCount: number): SeatIndex | null {
  const taken = new Set(seats.map((stored) => stored.seatIndex));
  for (let seat = 0; seat < seatCount; seat += 1) {
    if (!taken.has(seat)) return seat;
  }
  return null;
}

export function listHumanSeats(seats: readonly StoredSeat[]): SeatIndex[] {
  return seats.filter((stored) => stored.kind === 'human').map((stored) => stored.seatIndex);
}

// @FollowsBlueprint core-decision
export function refuseBotSeats(
  bots: readonly BotSeatChoice[],
  humanSeats: readonly SeatIndex[],
  seatCount: number,
): GameErrorCode | null {
  const chosen = bots.map((bot) => bot.seat);
  if (new Set(chosen).size !== chosen.length) return 'seat-not-open';
  if (chosen.some((seat) => seat >= seatCount || humanSeats.includes(seat))) return 'seat-not-open';
  return null;
}

export function refuseSeatCount(
  seats: readonly StoredSeat[],
  seatCount: number,
  isReplacingBots: boolean,
): GameErrorCode | null {
  const isStaying = (stored: StoredSeat): boolean => stored.kind === 'human' || !isReplacingBots;
  return seats.some((stored) => isStaying(stored) && stored.seatIndex >= seatCount)
    ? 'seat-not-open'
    : null;
}

export function refuseColour(
  seats: readonly StoredSeat[],
  seat: SeatIndex,
  colour: PlayerColour | undefined,
): GameErrorCode | null {
  return seats.some((stored) => stored.seatIndex !== seat && stored.colour === colour)
    ? 'colour-taken'
    : null;
}

export interface LobbyChangeRequest {
  readonly seat: SeatIndex;
  readonly hostSeat: SeatIndex;
  readonly seats: readonly StoredSeat[];
  readonly seatCount: number;
  readonly changesSettings: boolean;
  readonly bots: readonly BotSeatChoice[] | undefined;
  readonly colour: PlayerColour | undefined;
}

export function refuseLobbyChange(request: LobbyChangeRequest): GameErrorCode | null {
  const { seat, seats, seatCount, bots, colour } = request;
  const isHostChange = request.changesSettings || bots !== undefined;
  if (isHostChange && seat !== request.hostSeat) return 'not-host';
  return (
    refuseSeatCount(seats, seatCount, bots !== undefined) ??
    (bots === undefined ? null : refuseBotSeats(bots, listHumanSeats(seats), seatCount)) ??
    refuseColour(seats, seat, colour)
  );
}

export function withRefusal(
  answer: GameAnswer,
  refusal: Refusal | null,
): GameAnswer | RefusedAnswer {
  return refusal === null ? answer : { ...answer, refused: refusal };
}

export const ANSWER_ACCEPTED = 200;
export const ANSWER_REFUSED = 409;

export function selectAnswerStatus(
  answer: GameAnswer | RefusedAnswer,
): typeof ANSWER_ACCEPTED | typeof ANSWER_REFUSED {
  return 'refused' in answer ? ANSWER_REFUSED : ANSWER_ACCEPTED;
}

export function describeGameFacts(game: StoredGame): Record<string, string | number | null> {
  return {
    'game.map_seed': game.settings.mapSeed,
    'game.revision': game.revision,
    'game.status': game.status,
    'game.mode': game.settings.mode,
    'game.seat_count': game.settings.seatCount,
    'game.group_id': game.groupId,
  };
}
