import type { HandCardCounts, Resource } from '../board/board.types';
import { RESOURCES } from '../board/board.types';
import { listPillageableCities } from '../cities/barbarian.core';
import { readCitiesSeat, requireCities } from '../cities/cities-access.core';
import { countDefenders, DEFENDERS_PER_LEVEL } from '../cities/defender.core';
import { canPlaceDeserter, selectReturnedCards } from '../cities/progress-answers.core';
import { countProgressCards, PROGRESS_HAND_LIMIT } from '../cities/progress-draw.core';
import { hasCommodity } from '../cities/progress-trade.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { requireSeat } from '../rules/game-access.core';
import { addCards, countCards, readCount, removeCards } from '../rules/hand.core';

const DEBTS: ReadonlySet<PendingDecision['kind']> = new Set<PendingDecision['kind']>([
  'discard',
  'give-cards',
  'give-commodity',
]);

function hasResource(cards: Readonly<Partial<Record<Resource, number>>>): boolean {
  return RESOURCES.some((resource) => readCount(cards, resource) > 0);
}

function capCount<TDecision extends PendingDecision & { readonly count: number }>(
  state: GameState,
  decision: TDecision,
  payer: SeatIndex,
): TDecision | null {
  const count = Math.min(decision.count, countCards(requireSeat(state, payer).hand));
  return count === 0 ? null : { ...decision, count };
}

function keepUnless<TDecision extends PendingDecision>(
  isMoot: boolean,
  decision: TDecision,
): TDecision | null {
  return isMoot ? null : decision;
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function fitDecision(state: GameState, decision: PendingDecision): PendingDecision | null {
  const { seat } = decision;
  switch (decision.kind) {
    case 'move-blocker':
      return decision;
    case 'discard':
    case 'give-cards':
      return capCount(state, decision, seat);
    case 'take-cards':
      return capCount(state, decision, decision.from);
    case 'steal': {
      const victims = decision.victims.filter(
        (victim) => countCards(requireSeat(state, victim).hand) > 0,
      );
      return keepUnless(victims.length === 0, { ...decision, victims });
    }
    case 'choose-gold':
    case 'choose-aqueduct-resource':
      return keepUnless(!hasResource(state.bank), decision);
    case 'choose-pillaged-city': {
      const standing = listPillageableCities(state, seat);
      const cities = decision.cities.filter((city) => standing.includes(city));
      return keepUnless(cities.length === 0, { ...decision, cities });
    }
    case 'relocate-defender':
      return keepUnless(
        countDefenders(state, seat, decision.level) >= DEFENDERS_PER_LEVEL,
        decision,
      );
    case 'place-deserted-defender':
      return keepUnless(!canPlaceDeserter(state, seat, decision.level), decision);
    case 'remove-defender':
      return keepUnless(
        requireCities(state).defenders.every((defender) => defender.seat !== seat),
        decision,
      );
    case 'discard-progress-card':
      return keepUnless(
        countProgressCards(readCitiesSeat(state, seat).progressCards) <= PROGRESS_HAND_LIMIT,
        decision,
      );
    case 'choose-progress-reward':
      return keepUnless(
        Object.values(requireCities(state).progressDecks).every(
          (deck) => countProgressCards(deck) === 0,
        ),
        decision,
      );
    case 'give-commodity':
      return keepUnless(
        !hasCommodity(state, seat) || !hasResource(requireSeat(state, decision.to).hand),
        decision,
      );
    case 'take-progress-card':
      return keepUnless(
        countProgressCards(readCitiesSeat(state, decision.from).progressCards) === 0,
        decision,
      );
  }
}

export function fitOwedDecisions(state: GameState): GameState {
  const fitted = state.pending.map((decision) => fitDecision(state, decision));
  return { ...state, pending: fitted.filter((decision) => decision !== null) };
}

function isWholeHandOwed(state: GameState, seat: SeatIndex): boolean {
  return state.pending.some((decision) =>
    decision.kind === 'take-cards'
      ? decision.from === seat
      : decision.seat === seat && DEBTS.has(decision.kind),
  );
}

export function countOwedCards(state: GameState, seat: SeatIndex): HandCardCounts {
  const { hand } = requireSeat(state, seat);
  if (isWholeHandOwed(state, seat)) return hand;
  return state.pending
    .filter((decision) => decision.kind === 'give-commodity' && decision.to === seat)
    .reduce<HandCardCounts>(
      (owed) => addCards(owed, selectReturnedCards(removeCards(hand, owed))),
      {},
    );
}
