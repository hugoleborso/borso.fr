import { applyCitiesRoll } from '../cities/cities-roll.core';
import type { GameState } from '../game-state.types';
import { BLOCKER_TOTAL, sumDice } from '../rules/dice.core';
import {
  acceptPlay,
  type Play,
  type PlayContext,
  refusePlay,
  requireOutcome,
} from '../rules/play.core';
import { applyRoll } from '../rules/roll.core';
import {
  addClock,
  forgetIntervalFlags,
  isRushRunning,
  MILLISECONDS_PER_SECOND,
  pauseRush,
  type RushGame,
  scheduleRushRoll,
} from '../rush/rush-clock.core';
import { settleRushVictory } from '../rush/rush-victory.core';
import type { RushState } from '../rush/rush.types';

function rollRush(state: RushGame, context: PlayContext): GameState {
  const dice = requireOutcome(context, 'dice');
  const roller = state.rush.nextBlockerMover;
  const rush: RushState = { ...state.rush, interval: state.rush.interval + 1, votedDone: [] };
  const asTurn: GameState = {
    ...forgetIntervalFlags(state),
    trades: [],
    // Stryker disable next-line BooleanLiteral: equivalent mutant, recordRoll sets hasRolled to true on the turn it is given before anything reads it.
    turn: { seat: roller, number: rush.interval, hasRolled: false, buildWindow: null },
  };
  const resolved =
    state.cities === null
      ? applyRoll(asTurn, roller, context)
      : applyCitiesRoll(asTurn, roller, context);
  const settled: RushGame = { ...resolved, rush, turn: null };
  const fullClock = state.settings.rushClockSeconds * MILLISECONDS_PER_SECOND;
  const returned =
    resolved.phase === 'main'
      ? scheduleRushRoll(settled, rush, addClock(state, context.at))
      : pauseRush(settled, sumDice(dice) === BLOCKER_TOTAL ? 'seven' : 'roll-decisions', fullClock);
  return settleRushVictory(returned, roller);
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareRushRoll(state: GameState, interval: number): Play {
  if (!isRushRunning(state) || state.phase !== 'rush-live' || state.rush.interval !== interval) {
    return refusePlay('wrong-phase');
  }
  return acceptPlay((context) => rollRush(state, context));
}
