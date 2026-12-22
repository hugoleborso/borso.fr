import type { Refusal } from '../action.types';
import {
  type Commodity,
  type HandCardCounts,
  RESOURCES,
  type VertexId,
} from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { settleLongestRoad } from '../rules/award.core';
import { moveCardsBetweenSeats } from '../rules/build-cost.core';
import { requireSeat } from '../rules/game-access.core';
import { changeCount, countCards, hasCards, isCountableHand, readCount } from '../rules/hand.core';
import { decidePlay, type Play, type PlayContext, requireOutcome } from '../rules/play.core';
import {
  dropCitiesDecision,
  type CitiesDecisionOf,
  readCitiesSeat,
  refuseCitiesDecision,
  requireCities,
  requireCitiesDecision,
  updateCities,
  updateCitiesSeat,
} from './cities-access.core';
import type {
  CitiesDecision,
  DefenderLevel,
  ImprovementTrack,
  ProgressCardKind,
} from './cities.types';
import { continueCitiesRoll } from './cities-roll.core';
import {
  countDefenders,
  DEFENDERS_PER_LEVEL,
  findOwnDefender,
  refuseFreeSpot,
} from './defender.core';
import {
  countProgressCards,
  PROGRESS_HAND_LIMIT,
  returnCardToDeck,
  takeProgressCard,
} from './progress-draw.core';
import { raiseDecisions, resumeAfterDecisions } from './progress-effect.core';

function refuseUnless<TKind extends CitiesDecision['kind']>(
  state: GameState,
  seat: SeatIndex,
  kind: TKind,
  isAllowed: (decision: CitiesDecisionOf<TKind>) => boolean,
): Refusal | null {
  const refusal = refuseCitiesDecision(state, seat, kind);
  if (refusal !== null) return refusal;
  return isAllowed(requireCitiesDecision(state, seat, kind)) ? null : 'invalid-choice';
}

function settleRoll(state: GameState): GameState {
  return state.pending.length === 0 ? continueCitiesRoll(state) : state;
}

export function selectReturnedCards(hand: HandCardCounts): HandCardCounts {
  const most = Math.max(...RESOURCES.map((resource) => readCount(hand, resource)));
  return RESOURCES.filter((resource) => most > 0 && readCount(hand, resource) === most)
    .slice(0, 1)
    .reduce<HandCardCounts>((cards, resource) => changeCount(cards, resource, 1), {});
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareGiveCommodity(
  state: GameState,
  seat: SeatIndex,
  commodity: Commodity,
): Play {
  const refusal = refuseUnless(
    state,
    seat,
    'give-commodity',
    () => readCount(requireSeat(state, seat).hand, commodity) > 0,
  );
  return decidePlay(refusal, () => {
    const { to } = requireCitiesDecision(state, seat, 'give-commodity');
    const given = moveCardsBetweenSeats(state, seat, to, { [commodity]: 1 });
    const returned = selectReturnedCards(requireSeat(given, to).hand);
    const exchanged = moveCardsBetweenSeats(given, to, seat, returned);
    return resumeAfterDecisions(dropCitiesDecision(exchanged, seat, 'give-commodity'));
  });
}

function isExactHand(cards: HandCardCounts, count: number, hand: HandCardCounts): boolean {
  return isCountableHand(cards) && countCards(cards) === count && hasCards(hand, cards);
}

export function prepareGiveCards(state: GameState, seat: SeatIndex, cards: HandCardCounts): Play {
  const refusal = refuseUnless(state, seat, 'give-cards', (decision) =>
    isExactHand(cards, decision.count, requireSeat(state, seat).hand),
  );
  return decidePlay(refusal, () => {
    const { to } = requireCitiesDecision(state, seat, 'give-cards');
    const given = moveCardsBetweenSeats(state, seat, to, cards);
    return resumeAfterDecisions(dropCitiesDecision(given, seat, 'give-cards'));
  });
}

export function prepareTakeCards(state: GameState, seat: SeatIndex, cards: HandCardCounts): Play {
  const refusal = refuseUnless(state, seat, 'take-cards', (decision) =>
    isExactHand(cards, decision.count, requireSeat(state, decision.from).hand),
  );
  return decidePlay(refusal, () => {
    const { from } = requireCitiesDecision(state, seat, 'take-cards');
    const taken = moveCardsBetweenSeats(state, from, seat, cards);
    return resumeAfterDecisions(dropCitiesDecision(taken, seat, 'take-cards'));
  });
}

export function prepareTakeProgressCard(
  state: GameState,
  seat: SeatIndex,
  card: ProgressCardKind,
): Play {
  const refusal = refuseUnless(
    state,
    seat,
    'take-progress-card',
    (decision) => readCount(readCitiesSeat(state, decision.from).progressCards, card) > 0,
  );
  return decidePlay(refusal, () => {
    const { from } = requireCitiesDecision(state, seat, 'take-progress-card');
    const lost = updateCitiesSeat(state, from, (current) => ({
      progressCards: changeCount(current.progressCards, card, -1),
    }));
    const taken = updateCitiesSeat(lost, seat, (current) => ({
      progressCards: changeCount(current.progressCards, card, 1),
    }));
    return resumeAfterDecisions(dropCitiesDecision(taken, seat, 'take-progress-card'));
  });
}

export function canPlaceDeserter(state: GameState, seat: SeatIndex, level: DefenderLevel): boolean {
  const hasSpareDefender = countDefenders(state, seat, level) < DEFENDERS_PER_LEVEL;
  return (
    hasSpareDefender &&
    state.board.vertices.some((vertex) => refuseFreeSpot(state, seat, vertex.id) === null)
  );
}

export function prepareRemoveDefender(state: GameState, seat: SeatIndex, vertex: VertexId): Play {
  const refusal = refuseUnless(
    state,
    seat,
    'remove-defender',
    () => findOwnDefender(state, seat, vertex) !== null,
  );
  return decidePlay(refusal, () => {
    const decision = requireCitiesDecision(state, seat, 'remove-defender');
    const { defenders } = requireCities(state);
    const deserters = defenders.filter((defender) => defender.vertex === vertex);
    const removed = dropCitiesDecision(
      settleLongestRoad(
        updateCities(state, () => ({
          defenders: defenders.filter((defender) => defender.vertex !== vertex),
        })),
      ),
      seat,
      'remove-defender',
    );
    const placements = deserters
      .filter((deserter) => canPlaceDeserter(removed, decision.for, deserter.level))
      .map((deserter): PendingDecision => ({
        kind: 'place-deserted-defender',
        seat: decision.for,
        level: deserter.level,
      }));
    return placements.length === 0
      ? resumeAfterDecisions(removed)
      : raiseDecisions(removed, placements);
  });
}

export function preparePlaceDesertedDefender(
  state: GameState,
  seat: SeatIndex,
  vertex: VertexId,
): Play {
  const refusal =
    refuseCitiesDecision(state, seat, 'place-deserted-defender') ??
    refuseFreeSpot(state, seat, vertex);
  return decidePlay(refusal, () => {
    const { level } = requireCitiesDecision(state, seat, 'place-deserted-defender');
    const placed = settleLongestRoad(
      updateCities(state, (cities) => ({
        defenders: [
          ...cities.defenders,
          { vertex, seat, level, isActive: false, hasActedThisTurn: false },
        ],
      })),
    );
    return resumeAfterDecisions(dropCitiesDecision(placed, seat, 'place-deserted-defender'));
  });
}

export function prepareDiscardProgressCard(
  state: GameState,
  seat: SeatIndex,
  card: ProgressCardKind,
): Play {
  const refusal = refuseUnless(
    state,
    seat,
    'discard-progress-card',
    () => readCount(readCitiesSeat(state, seat).progressCards, card) > 0,
  );
  return decidePlay(refusal, () =>
    settleRoll(
      dropCitiesDecision(returnCardToDeck(state, seat, card), seat, 'discard-progress-card'),
    ),
  );
}

function drawReward(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
  context: PlayContext,
): GameState {
  const [draw, ...extra] = requireOutcome(context, 'progressCards');
  const deck = requireCities(state).progressDecks[track];
  if (draw?.seat !== seat || extra.length > 0 || readCount(deck, draw.card) === 0) {
    throw new IllegalStateError(`Record ${context.revision} draws no reward of ${track}`);
  }
  const drawn = takeProgressCard(state, track, draw);
  const held = countProgressCards(readCitiesSeat(drawn, seat).progressCards);
  return held > PROGRESS_HAND_LIMIT
    ? raiseDecisions(drawn, [{ kind: 'discard-progress-card', seat }])
    : drawn;
}

export function prepareChooseProgressReward(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
): Play {
  const decisionRefusal = refuseCitiesDecision(state, seat, 'choose-progress-reward');
  const refusal =
    decisionRefusal ??
    (countProgressCards(requireCities(state).progressDecks[track]) > 0 ? null : 'deck-empty');
  return decidePlay(refusal, (context) => {
    const chosen = dropCitiesDecision(state, seat, 'choose-progress-reward');
    return settleRoll(drawReward(chosen, seat, track, context));
  });
}
