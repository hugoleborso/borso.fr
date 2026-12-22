import { finishCitiesRoll, openCitiesRoll, readRolledDice } from '../cities/cities-roll.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { BLOCKER_TOTAL, sumDice } from '../rules/dice.core';
import { acceptPlay, type Play, type PlayContext, refusePlay } from '../rules/play.core';
import { applyRoll } from '../rules/roll.core';
import {
  addClock,
  forgetIntervalFlags,
  isRushRunning,
  pauseRush,
  type RushGame,
  scheduleDecisionDelays,
  scheduleRushRoll,
} from '../rush/rush-clock.core';
import { settleRushVictory } from '../rush/rush-victory.core';
import type { RushState } from '../rush/rush.types';
import { fitOwedDecisions } from './owed-decision.core';

interface ResolvedRoll {
  readonly state: GameState;
  readonly raisedFirst: readonly PendingDecision[];
}

function resolveRoll(asTurn: GameState, roller: SeatIndex, context: PlayContext): ResolvedRoll {
  if (asTurn.cities === null) {
    return { state: applyRoll(asTurn, roller, context), raisedFirst: [] };
  }
  const opened = openCitiesRoll(asTurn, roller, context);
  return { state: finishCitiesRoll({ ...opened, pending: [] }), raisedFirst: opened.pending };
}

function rollRush(state: RushGame, context: PlayContext): GameState {
  const dice = readRolledDice(state, context);
  const roller = state.rush.nextBlockerMover;
  const rush: RushState = { ...state.rush, interval: state.rush.interval + 1, votedDone: [] };
  const asTurn: GameState = {
    ...forgetIntervalFlags(state),
    trades: [],
    pending: [],
    // Stryker disable next-line BooleanLiteral: equivalent mutant, recordRoll sets hasRolled to true on the turn it is given before anything reads it.
    turn: { seat: roller, number: rush.interval, hasRolled: false, buildWindow: null },
  };
  const resolved = resolveRoll(asTurn, roller, context);
  const owed = [...state.pending, ...resolved.raisedFirst];
  const settled: RushGame = { ...resolved.state, rush, turn: null };
  if (sumDice(dice) === BLOCKER_TOTAL) {
    return settleRushVictory(pauseRush(settled, owed, context.at), roller);
  }
  const live = scheduleRushRoll(settled, rush, addClock(state, context.at));
  const waiting = fitOwedDecisions({ ...live, pending: [...owed, ...settled.pending] });
  return settleRushVictory(scheduleDecisionDelays(waiting, context.at), roller);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareRushRoll(state: GameState, interval: number): Play {
  if (!isRushRunning(state) || state.phase !== 'rush-live' || state.rush.interval !== interval) {
    return refusePlay('wrong-phase');
  }
  return acceptPlay((context) => rollRush(state, context));
}
