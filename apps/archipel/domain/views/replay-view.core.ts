import type { ActionRecord } from '../action.types';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceAll } from '../reduce.core';
import { createInitialState } from '../rules/initial-state.core';
import type { ReplayLog, ReplayView } from './replay-view.types';

// @FollowsBlueprint core-decision
export function foldReplay(
  initial: GameState,
  records: readonly ActionRecord[],
  uptoRevision: number,
): GameState {
  return reduceAll(
    initial,
    records.filter((record) => record.revision <= uptoRevision),
  );
}

export function buildReplayView(log: ReplayLog, uptoRevision: number): ReplayView {
  const initial = createInitialState(log.settings);
  if (reduceAll(initial, log.records).phase !== 'finished') {
    throw new IllegalStateError(`Game ${log.code} is not finished, so it has no replay`);
  }
  return {
    revision: uptoRevision,
    state: foldReplay(initial, log.records, uptoRevision),
    records: log.records,
  };
}
