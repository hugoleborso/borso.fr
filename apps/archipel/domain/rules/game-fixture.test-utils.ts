import type {
  Action,
  ActionRecord,
  Actor,
  RandomOutcome,
  Refusal,
  ServerEvent,
} from '../action.types';
import type { EdgeId, HandCardCounts, VertexId } from '../board/board.types';
import { requireEdge, requireVertex } from '../board/board-graph.core';
import type { GameSettings, SeatIndex } from '../game-settings.types';
import type {
  BuildingKind,
  DevelopmentCardCounts,
  GameState,
  SeatState,
} from '../game-state.types';
import { reduceRecord } from '../reduce.core';
import { updateSeat } from './game-access.core';
import { readCount } from './hand.core';
import { createInitialState } from './initial-state.core';

export const MOMENT = '2026-12-20T10:00:00.000Z';

export function listCopies<TKey extends string>(
  keys: readonly TKey[],
  counts: Readonly<Partial<Record<TKey, number>>>,
): TKey[] {
  return keys.flatMap((key) => Array.from({ length: readCount(counts, key) }, () => key));
}

// @FollowsBlueprint test-fixtures-object-mother
export function makeSettings(overrides: Partial<GameSettings> = {}): GameSettings {
  return {
    mode: 'classic',
    expansions: [],
    dice: 'random',
    mapLayout: 'standard',
    pointTarget: 10,
    friendlyBlocker: false,
    rushClockSeconds: 60,
    turnTimerSeconds: null,
    seatCount: 4,
    mapSeed: 'fixture-seed',
    ...overrides,
  };
}

export function makeLobby(overrides: Partial<GameSettings> = {}): GameState {
  return createInitialState(makeSettings(overrides));
}

export function makeMainPhase(
  seat: SeatIndex = 0,
  overrides: Partial<GameSettings> = {},
): GameState {
  return {
    ...makeLobby(overrides),
    phase: 'main',
    turn: { seat, number: 1, hasRolled: true, buildWindow: null },
  };
}

export function makeRecord(
  state: GameState,
  actor: Actor,
  action: Action | ServerEvent,
  outcome: RandomOutcome | null = null,
): ActionRecord {
  return {
    revision: state.revision + 1,
    actor,
    action,
    outcome,
    at: MOMENT,
    revisionSeen: state.revision,
  };
}

export function act(
  state: GameState,
  seat: SeatIndex,
  action: Action,
  outcome: RandomOutcome | null = null,
): GameState {
  const reduced = reduceRecord(state, makeRecord(state, { kind: 'seat', seat }, action, outcome));
  if (reduced.kind === 'refused') throw new Error(`Refused ${action.type}: ${reduced.refusal}`);
  return reduced.state;
}

export function refusalOf(state: GameState, seat: SeatIndex, action: Action): Refusal | null {
  const reduced = reduceRecord(state, makeRecord(state, { kind: 'seat', seat }, action));
  return reduced.kind === 'refused' ? reduced.refusal : null;
}

export function happen(
  state: GameState,
  event: ServerEvent,
  outcome: RandomOutcome | null = null,
): GameState {
  const reduced = reduceRecord(state, makeRecord(state, { kind: 'clock' }, event, outcome));
  if (reduced.kind === 'refused') throw new Error(`Refused ${event.type}: ${reduced.refusal}`);
  return reduced.state;
}

export function changeSeat(
  state: GameState,
  seat: SeatIndex,
  change: Partial<SeatState>,
): GameState {
  return updateSeat(state, seat, (current) => ({ ...current, ...change }));
}

export function withHand(state: GameState, seat: SeatIndex, hand: HandCardCounts): GameState {
  return changeSeat(state, seat, { hand });
}

export function withDevelopmentCards(
  state: GameState,
  seat: SeatIndex,
  developmentCards: DevelopmentCardCounts,
): GameState {
  return changeSeat(state, seat, { developmentCards });
}

export function withBuilding(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
  kind: BuildingKind = 'settlement',
): GameState {
  return { ...state, buildings: [...state.buildings, { vertex, seat, kind }] };
}

export function withRoads(state: GameState, seat: SeatIndex, edges: readonly EdgeId[]): GameState {
  return { ...state, roads: [...state.roads, ...edges.map((edge) => ({ edge, seat }))] };
}

export function getEdgeBetween(state: GameState, first: VertexId, second: VertexId): EdgeId {
  const edge = requireVertex(state.board, first).edges.find((candidate) =>
    requireEdge(state.board, candidate).vertices.includes(second),
  );
  if (edge === undefined) throw new Error(`No edge joins ${first} and ${second}`);
  return edge;
}

export function listPathEdges(state: GameState, path: readonly VertexId[]): EdgeId[] {
  return path.slice(1).map((vertex, index) => getEdgeBetween(state, path[index] ?? vertex, vertex));
}
