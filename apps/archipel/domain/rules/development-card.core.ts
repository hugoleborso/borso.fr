import type { DevelopmentCardPlay, Refusal } from '../action.types';
import type { MapSize } from '../board/map-recipe.core';
import type { SeatIndex } from '../game-settings.types';
import {
  DEVELOPMENT_CARDS,
  type DevelopmentCardCounts,
  type DevelopmentCardKind,
  type GameState,
} from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { settleLargestArmy } from './award.core';
import { startBlockerMove } from './blocker.core';
import { canAfford, moveCardsBetweenSeats, moveCardsFromBank, payFor } from './build-cost.core';
import { refuseBuildingTurn, refuseTurnAction, requireSeat, updateSeat } from './game-access.core';
import { changeCount, hasCards, readCount } from './hand.core';
import { decidePlay, type Play, requireOutcome } from './play.core';

export const ROAD_BUILDING_ROADS = 2;

export const DEVELOPMENT_DECKS: Readonly<Record<MapSize, DevelopmentCardCounts>> = {
  base: { knight: 14, 'road-building': 2, 'year-of-plenty': 2, monopoly: 2, 'victory-point': 5 },
  large: { knight: 20, 'road-building': 3, 'year-of-plenty': 3, monopoly: 3, 'victory-point': 5 },
};

export function countDevelopmentCards(counts: DevelopmentCardCounts): number {
  return DEVELOPMENT_CARDS.reduce((total, card) => total + readCount(counts, card), 0);
}

function refuseBuy(state: GameState, seat: SeatIndex): Refusal | null {
  if (countDevelopmentCards(state.decks.developmentCards) === 0) return 'deck-empty';
  return canAfford(state, seat, 'development-card') ? null : 'insufficient-resources';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareBuyDevelopmentCard(state: GameState, seat: SeatIndex): Play {
  return decidePlay(refuseBuildingTurn(state, seat) ?? refuseBuy(state, seat), (context) => {
    const card = requireOutcome(context, 'developmentCard');
    if (readCount(state.decks.developmentCards, card) === 0) {
      throw new IllegalStateError(`Record ${context.revision} draws a ${card} the deck lacks`);
    }
    const paid = payFor(state, seat, 'development-card');
    const bought = updateSeat(paid, seat, (current) => ({
      ...current,
      developmentCards: changeCount(current.developmentCards, card, 1),
      thisTurn: {
        ...current.thisTurn,
        developmentCardsBought: changeCount(current.thisTurn.developmentCardsBought, card, 1),
      },
    }));
    return {
      ...bought,
      decks: {
        ...bought.decks,
        developmentCards: changeCount(bought.decks.developmentCards, card, -1),
      },
    };
  });
}

export function countPlayableCards(
  state: GameState,
  seat: SeatIndex,
  card: DevelopmentCardKind,
): number {
  const current = requireSeat(state, seat);
  return (
    readCount(current.developmentCards, card) -
    readCount(current.thisTurn.developmentCardsBought, card)
  );
}

function refusePlayCard(
  state: GameState,
  seat: SeatIndex,
  card: DevelopmentCardPlay,
): Refusal | null {
  if (requireSeat(state, seat).thisTurn.hasPlayedDevelopmentCard) return 'card-not-playable';
  if (countPlayableCards(state, seat, card.kind) === 0) return 'card-not-playable';
  if (card.kind !== 'year-of-plenty') return null;
  const [first, second] = card.resources;
  const wanted = changeCount({ [first]: 1 }, second, 1);
  return hasCards(state.bank, wanted) ? null : 'bank-empty';
}

function takeMonopoly(
  state: GameState,
  seat: SeatIndex,
  card: DevelopmentCardPlay & { readonly kind: 'monopoly' },
): GameState {
  return state.seats.reduce(
    (taken, current) =>
      moveCardsBetweenSeats(taken, current.seat, seat, {
        [card.resource]: readCount(current.hand, card.resource),
      }),
    state,
  );
}

function applyCard(state: GameState, seat: SeatIndex, card: DevelopmentCardPlay): GameState {
  switch (card.kind) {
    case 'knight': {
      const knighted = updateSeat(state, seat, (current) => ({
        ...current,
        playedKnights: current.playedKnights + 1,
      }));
      return startBlockerMove(settleLargestArmy(knighted), seat);
    }
    case 'road-building':
      return updateSeat(state, seat, (current) => ({
        ...current,
        freeRoads: Math.min(ROAD_BUILDING_ROADS, current.supply.roads),
      }));
    case 'year-of-plenty': {
      const [first, second] = card.resources;
      return moveCardsFromBank(state, seat, changeCount({ [first]: 1 }, second, 1));
    }
    case 'monopoly':
      return takeMonopoly(state, seat, card);
  }
}

export function preparePlayDevelopmentCard(
  state: GameState,
  seat: SeatIndex,
  card: DevelopmentCardPlay,
): Play {
  return decidePlay(
    refuseTurnAction(state, seat, ['roll', 'main']) ?? refusePlayCard(state, seat, card),
    () => {
      const spent = updateSeat(state, seat, (current) => ({
        ...current,
        developmentCards: changeCount(current.developmentCards, card.kind, -1),
        thisTurn: { ...current.thisTurn, hasPlayedDevelopmentCard: true },
      }));
      return applyCard(spent, seat, card);
    },
  );
}
