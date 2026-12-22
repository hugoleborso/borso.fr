import type { Refusal } from '../action.types';
import { RESOURCES, type Resource } from '../board/board.types';
import { requireAt } from '../board/board-graph.core';
import type { DicePair } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { startSeven } from '../rules/blocker.core';
import { moveCardsFromBank } from '../rules/build-cost.core';
import { BLOCKER_TOTAL, sumDice } from '../rules/dice.core';
import { refuseTurnAction, requireSeat, requireTurn } from '../rules/game-access.core';
import { countCards, readCount } from '../rules/hand.core';
import { decidePlay, type Play, type PlayContext, requireOutcome } from '../rules/play.core';
import { produceResources } from '../rules/production.core';
import { recordRoll } from '../rules/roll.core';
import { startGoldChoices } from '../sea/gold.core';
import { advanceBarbarians } from './barbarian.core';
import { dropCitiesDecision, refuseCitiesDecision, updateCities } from './cities-access.core';
import { readImprovement } from './improvement.core';
import { drawProgressCards, readRedDie } from './progress-draw.core';

export const AQUEDUCT_LEVEL = 3;

function offerAqueduct(before: GameState, after: GameState): GameState {
  const hasBankResource = RESOURCES.some((resource) => readCount(after.bank, resource) > 0);
  const decisions = after.seats
    .filter(
      (current) =>
        hasBankResource &&
        readImprovement(after, current.seat, 'science') >= AQUEDUCT_LEVEL &&
        !after.pending.some((decision) => decision.seat === current.seat) &&
        countCards(current.hand) === countCards(requireSeat(before, current.seat).hand),
    )
    .map((current): PendingDecision => ({ kind: 'choose-aqueduct-resource', seat: current.seat }));
  return decisions.length === 0
    ? after
    : { ...after, phase: 'awaiting-decisions', pending: [...after.pending, ...decisions] };
}

export function finishCitiesRoll(state: GameState): GameState {
  const total = sumDice(requireAt(state.diceHistory, state.diceHistory.length - 1).dice);
  const ready: GameState = { ...state, phase: 'main' };
  if (total === BLOCKER_TOTAL) return startSeven(ready, requireTurn(state).seat);
  return offerAqueduct(ready, startGoldChoices(produceResources(ready, total), total));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function continueCitiesRoll(state: GameState): GameState {
  return state.rush === null ? finishCitiesRoll(state) : state;
}

export function readRolledDice(state: GameState, context: PlayContext): DicePair {
  return state.cities?.chosenDice ?? requireOutcome(context, 'dice');
}

export function openCitiesRoll(state: GameState, seat: SeatIndex, context: PlayContext): GameState {
  const dice = readRolledDice(state, context);
  const face = requireOutcome(context, 'eventDie');
  const rolled = updateCities(recordRoll(state, seat, dice, face, context.revision), (cities) => ({
    chosenDice: null,
    defenders: cities.defenders.map((defender) => ({ ...defender, hasActedThisTurn: false })),
  }));
  return face === 'barbarians'
    ? advanceBarbarians(rolled)
    : drawProgressCards(
        rolled,
        face,
        readRedDie(dice),
        requireOutcome(context, 'progressCards'),
        context.revision,
      );
}

function applyCitiesRoll(state: GameState, seat: SeatIndex, context: PlayContext): GameState {
  const opened = openCitiesRoll(state, seat, context);
  return opened.pending.length === 0
    ? finishCitiesRoll(opened)
    : { ...opened, phase: 'awaiting-decisions' };
}

export function prepareCitiesRoll(state: GameState, seat: SeatIndex): Play {
  return decidePlay(refuseTurnAction(state, seat, ['roll']), (context) =>
    applyCitiesRoll(state, seat, context),
  );
}

function refuseAqueduct(state: GameState, seat: SeatIndex, resource: Resource): Refusal | null {
  const decisionRefusal = refuseCitiesDecision(state, seat, 'choose-aqueduct-resource');
  if (decisionRefusal !== null) return decisionRefusal;
  return readCount(state.bank, resource) > 0 ? null : 'bank-empty';
}

export function prepareChooseAqueductResource(
  state: GameState,
  seat: SeatIndex,
  resource: Resource,
): Play {
  return decidePlay(refuseAqueduct(state, seat, resource), () => {
    const resolved = dropCitiesDecision(
      moveCardsFromBank(state, seat, { [resource]: 1 }),
      seat,
      'choose-aqueduct-resource',
    );
    return resolved.pending.length === 0 ? { ...resolved, phase: 'main' } : resolved;
  });
}
