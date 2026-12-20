import type { EventDieFace } from '../cities/cities.types';
import type { DicePair } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { startSeven } from './blocker.core';
import { BLOCKER_TOTAL, drawBalancedPair, sumDice } from './dice.core';
import { refuseTurnAction, requireTurn } from './game-access.core';
import { decidePlay, type Play, type PlayContext, requireOutcome } from './play.core';
import { produceResources } from './production.core';
import { startGoldChoices } from '../sea/gold.core';

// @FollowsBlueprint core-decision
export function recordRoll(
  state: GameState,
  seat: SeatIndex,
  dice: DicePair,
  eventDie: EventDieFace | null,
  revision: number,
): GameState {
  const balancedDice = state.decks.balancedDice;
  return {
    ...state,
    phase: 'main',
    turn: { ...requireTurn(state), hasRolled: true },
    decks: {
      ...state.decks,
      balancedDice: balancedDice === null ? null : drawBalancedPair(balancedDice, dice),
    },
    diceHistory: [...state.diceHistory, { revision, dice, eventDie, roller: seat }],
  };
}

export function applyRoll(state: GameState, seat: SeatIndex, context: PlayContext): GameState {
  const dice = requireOutcome(context, 'dice');
  const rolled = recordRoll(state, seat, dice, null, context.revision);
  const total = sumDice(dice);
  return total === BLOCKER_TOTAL
    ? startSeven(rolled, seat)
    : startGoldChoices(produceResources(rolled, total), total);
}

export function prepareRoll(state: GameState, seat: SeatIndex): Play {
  return decidePlay(refuseTurnAction(state, seat, ['roll']), (context) =>
    applyRoll(state, seat, context),
  );
}
