import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { listSeatsAfter } from '../rules/game-access.core';
import { countVictoryPoints } from '../rules/victory.core';

// @FollowsBlueprint core-decision
export function settleRushVictory(state: GameState, actor: SeatIndex): GameState {
  const winner = [actor, ...listSeatsAfter(state, actor)].find(
    (seat) => countVictoryPoints(state, seat) >= state.settings.pointTarget,
  );
  if (winner === undefined) return state;
  return { ...state, phase: 'finished', winner, deadlines: [], trades: [], pending: [] };
}
