import type { ActionRecord } from '@domain/action.types';
import type { GameState } from '@domain/game-state.types';
import { IllegalStateError } from '@domain/illegal-state.core';
import { reduceRecord } from '@domain/reduce.core';

export const CHECKPOINT_INTERVAL = 25;

export interface TurnStart {
  readonly turn: number;
  readonly applied: number;
}

export interface ReplayTimeline {
  readonly records: readonly ActionRecord[];
  readonly checkpoints: readonly GameState[];
  readonly turnStarts: readonly TurnStart[];
  readonly interval: number;
}

// @FollowsBlueprint core-decision
export function applyRecord(state: GameState, record: ActionRecord): GameState {
  const reduced = reduceRecord(state, record);
  if (reduced.kind === 'refused') {
    throw new IllegalStateError(`Record ${record.revision} was refused: ${reduced.refusal}`);
  }
  return reduced.state;
}

export function readTurnNumber(state: GameState): number {
  return state.turn?.number ?? state.diceHistory.length;
}

interface Build {
  readonly state: GameState;
  readonly checkpoints: GameState[];
  readonly turnStarts: TurnStart[];
}

export function buildReplayTimeline(
  initial: GameState,
  records: readonly ActionRecord[],
  interval: number = CHECKPOINT_INTERVAL,
): ReplayTimeline {
  const built = records.reduce<Build>(
    (build, record, index) => {
      const state = applyRecord(build.state, record);
      const applied = index + 1;
      const turn = readTurnNumber(state);
      const isNewTurn = turn !== readTurnNumber(build.state);
      return {
        state,
        checkpoints: applied % interval === 0 ? [...build.checkpoints, state] : build.checkpoints,
        turnStarts: isNewTurn ? [...build.turnStarts, { turn, applied }] : build.turnStarts,
      };
    },
    { state: initial, checkpoints: [initial], turnStarts: [] },
  );
  return { records, checkpoints: built.checkpoints, turnStarts: built.turnStarts, interval };
}

export function clampApplied(timeline: ReplayTimeline, applied: number): number {
  return Math.min(timeline.records.length, Math.max(0, Math.round(applied)));
}

export function readStateAt(timeline: ReplayTimeline, applied: number): GameState {
  const target = clampApplied(timeline, applied);
  const checkpointIndex = Math.floor(target / timeline.interval);
  const start = timeline.checkpoints[checkpointIndex];
  if (start === undefined) throw new IllegalStateError('A replay timeline holds its first state');
  return timeline.records
    .slice(checkpointIndex * timeline.interval, target)
    .reduce(applyRecord, start);
}

export function readLastTurn(timeline: ReplayTimeline): number {
  return timeline.turnStarts.at(-1)?.turn ?? 0;
}

export function findTurnStart(timeline: ReplayTimeline, turn: number): number {
  return (
    timeline.turnStarts.find((start) => start.turn >= turn)?.applied ?? timeline.records.length
  );
}
