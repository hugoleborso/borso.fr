import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { acceptPlay, type Play, refusePlay } from '../rules/play.core';
import { isRushRunning, type RushGame, scheduleRushRoll } from './rush-clock.core';

function haveAllHumansVoted(state: RushGame): boolean {
  return state.seats
    .filter((current) => current.controller.kind === 'human')
    .every((current) => state.rush.votedDone.includes(current.seat));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareVoteDone(state: GameState, seat: SeatIndex): Play {
  if (!isRushRunning(state) || state.phase !== 'rush-live') return refusePlay('wrong-phase');
  if (state.rush.votedDone.includes(seat)) return refusePlay('already-voted');
  return acceptPlay((context) => {
    const voted: RushGame = {
      ...state,
      rush: { ...state.rush, votedDone: [...state.rush.votedDone, seat] },
    };
    return haveAllHumansVoted(voted) ? scheduleRushRoll(voted, voted.rush, context.at) : voted;
  });
}
