import type {
  Action,
  ActionRecord,
  Actor,
  RandomOutcome,
  Refusal,
  ServerEvent,
} from '../action.types';
import type { DicePair } from '../dice.types';
import type { GameSettings, SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { reduceRecord } from '../reduce.core';
import { addSeconds } from '../rules/deadline.core';
import { makeLobby, MOMENT } from '../rules/game-fixture.test-utils';
import { type RushGame, startRush } from './rush-clock.core';

export const RUSH_CLOCK = 30;

// @FollowsBlueprint test-fixtures-object-mother
export function makeRushGame(overrides: Partial<GameSettings> = {}): RushGame {
  return startRush(
    makeLobby({ mode: 'rush', rushClockSeconds: RUSH_CLOCK, ...overrides }),
    0,
    MOMENT,
  );
}

export function secondsLater(seconds: number): string {
  return addSeconds(MOMENT, seconds);
}

export function makeRecordAt(
  state: GameState,
  actor: Actor,
  action: Action | ServerEvent,
  occurredAt: string,
  outcome: RandomOutcome | null = null,
): ActionRecord {
  return {
    revision: state.revision + 1,
    actor,
    action,
    outcome,
    at: occurredAt,
    revisionSeen: state.revision,
  };
}

function applyRecord(state: GameState, record: ActionRecord): GameState {
  const reduced = reduceRecord(state, record);
  if (reduced.kind === 'refused') {
    throw new Error(`Refused ${record.action.type}: ${reduced.refusal}`);
  }
  return reduced.state;
}

export function actAt(
  state: GameState,
  seat: SeatIndex,
  action: Action,
  occurredAt: string = MOMENT,
  outcome: RandomOutcome | null = null,
): GameState {
  return applyRecord(
    state,
    makeRecordAt(state, { kind: 'seat', seat }, action, occurredAt, outcome),
  );
}

export function refusalAt(state: GameState, seat: SeatIndex, action: Action): Refusal | null {
  const reduced = reduceRecord(state, makeRecordAt(state, { kind: 'seat', seat }, action, MOMENT));
  return reduced.kind === 'refused' ? reduced.refusal : null;
}

export function rollAt(state: GameState, dice: DicePair, occurredAt: string): GameState {
  const interval = state.rush?.interval ?? 0;
  return applyRecord(
    state,
    makeRecordAt(state, { kind: 'clock' }, { type: 'rush-rolled', interval }, occurredAt, { dice }),
  );
}
