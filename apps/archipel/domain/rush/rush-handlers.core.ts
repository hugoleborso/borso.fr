import type { Action, Refusal } from '../action.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { decidePlay, type Play, refusePlay } from '../rules/play.core';
import { measureMillisecondsUntil, pauseRush, type RushGame, resumeRush } from './rush-clock.core';
import { settleRushVictory } from './rush-victory.core';
import { prepareVoteDone } from './rush-vote.core';
import type { RushPause } from './rush.types';

export type PrepareSeatAction = (state: GameState, seat: SeatIndex, action: Action) => Play;

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareRushAction(state: GameState, seat: SeatIndex): Play {
  return prepareVoteDone(state, seat);
}

function refuseOutsideRush(action: Action): Refusal | null {
  if (action.type === 'end-turn') return 'wrong-phase';
  const isCounter = action.type === 'answer-trade' && action.answer.kind === 'counter';
  return isCounter ? 'invalid-trade' : null;
}

function viewAsTurn(state: RushGame, seat: SeatIndex): GameState {
  const isLive = state.rush.clock.kind === 'running';
  return {
    ...state,
    phase: isLive ? 'main' : 'awaiting-decisions',
    turn: {
      seat: isLive ? seat : state.rush.nextBlockerMover,
      number: state.rush.interval,
      hasRolled: true,
      buildWindow: null,
    },
  };
}

function selectSeatPause(action: Action): RushPause {
  return action.type === 'play-development-card' ? 'knight' : 'defender';
}

function returnToRush(
  before: RushGame,
  action: Action,
  applied: GameState,
  occurredAt: string,
): GameState {
  const settled: RushGame = { ...applied, rush: before.rush, turn: null };
  const clock = before.rush.clock;
  const isLive = applied.phase === 'main';
  if (clock.kind === 'running') {
    return isLive
      ? { ...settled, phase: 'rush-live' }
      : pauseRush(
          settled,
          selectSeatPause(action),
          measureMillisecondsUntil(clock.nextRollAt, occurredAt),
        );
  }
  return isLive ? resumeRush(settled, clock, occurredAt) : { ...settled, phase: 'rush-paused' };
}

export function prepareRushSeatAction(
  state: RushGame,
  seat: SeatIndex,
  action: Action,
  prepareInTurn: PrepareSeatAction,
): Play {
  if (action.type === 'vote-done') return prepareRushAction(state, seat);
  const refusal = refuseOutsideRush(action);
  if (refusal !== null) return refusePlay(refusal);
  const play = prepareInTurn(viewAsTurn(state, seat), seat, action);
  return decidePlay(play.refusal, (context) =>
    settleRushVictory(returnToRush(state, action, play.apply(context), context.at), seat),
  );
}
