import type { Refusal } from '../action.types';
import type { HandCard, HandCardCounts, TileId } from '../board/board.types';
import { isLandTile } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, Phase } from '../game-state.types';
import { moveCardsBetweenSeats, moveCardsFromBank } from '../rules/build-cost.core';
import { refuseTurnAction, requireSeat, updateSeat } from '../rules/game-access.core';
import { hasCards, readCount } from '../rules/hand.core';
import { isEdgeOnNetwork, refuseRoadSpot } from '../rules/placement.core';
import { decidePlay, type Play, refusePlay } from '../rules/play.core';
import { readCitiesSeat, requireCities, updateCities } from './cities-access.core';
import { PROGRESS_CARDS, type ProgressCardPlay } from './cities.types';
import { placeWall, refuseWallSpot } from './city-wall.core';
import { returnCardToDeck } from './progress-draw.core';
import { describeEffect, type ProgressEffect } from './progress-effect.core';
import {
  describeCollectGifts,
  describeDesertDefender,
  describeDisplaceDefender,
  describeRemoveRoad,
  describeSabotage,
  describeSpy,
} from './progress-politics.core';
import {
  describeCheaperCity,
  describeCheaperImprovement,
  describeChooseDice,
  describeFreePromotions,
  describeSwapTokens,
} from './progress-science.core';
import {
  describeCheapTrades,
  describeForcedExchange,
  describePlaceMerchant,
  describeTakeFromLeader,
} from './progress-trade.core';

export const FREE_ROADS = 2;
export const BANK_GIFT_CARDS = 2;

function describeBankGift(state: GameState, seat: SeatIndex, gift: HandCardCounts): ProgressEffect {
  return describeEffect(hasCards(state.bank, gift) ? null : 'bank-empty', (current) =>
    moveCardsFromBank(current, seat, gift),
  );
}

function levyCard(state: GameState, seat: SeatIndex, card: HandCard): GameState {
  return state.seats
    .filter((current) => readCount(current.hand, card) > 0)
    .reduce(
      (levied, current) => moveCardsBetweenSeats(levied, current.seat, seat, { [card]: 1 }),
      state,
    );
}

function describeLevy(state: GameState, seat: SeatIndex, card: HandCard): ProgressEffect {
  const isHeldElsewhere = state.seats.some(
    (current) => current.seat !== seat && readCount(current.hand, card) > 0,
  );
  return describeEffect(isHeldElsewhere ? null : 'invalid-choice', (current) =>
    levyCard(current, seat, card),
  );
}

function refuseFreeRoads(state: GameState, seat: SeatIndex): Refusal | null {
  const { freeRoads, supply } = requireSeat(state, seat);
  if (freeRoads >= Math.min(FREE_ROADS, supply.roads)) return 'no-pieces-left';
  const hasSpot = state.board.edges.some(
    (edge) => refuseRoadSpot(state, edge.id) === null && isEdgeOnNetwork(state, seat, edge.id),
  );
  return hasSpot ? null : 'spot-not-legal';
}

function describeFreeRoads(state: GameState, seat: SeatIndex): ProgressEffect {
  return describeEffect(refuseFreeRoads(state, seat), (current) =>
    updateSeat(current, seat, (holder) => ({
      ...holder,
      freeRoads: Math.min(FREE_ROADS, holder.supply.roads),
    })),
  );
}

function describeActivateAllDefenders(state: GameState, seat: SeatIndex): ProgressEffect {
  const hasIdle = requireCities(state).defenders.some(
    (defender) => defender.seat === seat && !defender.isActive,
  );
  return describeEffect(hasIdle ? null : 'invalid-choice', (current) =>
    updateCities(current, (cities) => ({
      defenders: cities.defenders.map((defender) =>
        defender.seat === seat ? { ...defender, isActive: true } : defender,
      ),
    })),
  );
}

function refuseSweep(state: GameState, tile: TileId): Refusal | null {
  if (tile === state.blocker) return 'blocker-must-move';
  const target = state.board.tiles[tile];
  return target !== undefined && isLandTile(target) ? null : 'spot-not-legal';
}

type SciencePlay = Extract<
  ProgressCardPlay,
  { readonly kind: (typeof PROGRESS_CARDS)['science'][number] }
>;

function isSciencePlay(card: ProgressCardPlay): card is SciencePlay {
  return PROGRESS_CARDS.science.some((kind) => kind === card.kind);
}

function describeScienceCard(state: GameState, seat: SeatIndex, card: SciencePlay): ProgressEffect {
  switch (card.kind) {
    case 'choose-dice':
      return describeChooseDice(state, card.dice);
    case 'swap-number-tokens':
      return describeSwapTokens(state, card.tiles);
    case 'cheaper-improvement':
      return describeCheaperImprovement(state, seat, card.track);
    case 'free-city-wall':
      return describeEffect(refuseWallSpot(state, seat, card.vertex), (current) =>
        placeWall(current, card.vertex),
      );
    case 'double-wheat':
      return describeBankGift(state, seat, { wheat: BANK_GIFT_CARDS });
    case 'cheaper-city':
      return describeCheaperCity(state, seat, card.vertex);
    case 'double-ore':
      return describeBankGift(state, seat, { ore: BANK_GIFT_CARDS });
    case 'free-roads':
      return describeFreeRoads(state, seat);
    case 'free-promotions':
      return describeFreePromotions(state, seat, card.defenders);
  }
}

function describeCard(state: GameState, seat: SeatIndex, card: ProgressCardPlay): ProgressEffect {
  if (isSciencePlay(card)) return describeScienceCard(state, seat, card);
  switch (card.kind) {
    case 'forced-exchange':
      return describeForcedExchange(state, seat);
    case 'take-from-leader':
      return describeTakeFromLeader(state, seat, card.victim);
    case 'place-merchant':
      return describePlaceMerchant(state, seat, card.tile);
    case 'cheap-trades':
      return describeCheapTrades(state, seat, card.card);
    case 'resource-levy':
      return describeLevy(state, seat, card.resource);
    case 'commodity-levy':
      return describeLevy(state, seat, card.commodity);
    case 'blocker-sweep':
      return describeEffect(refuseSweep(state, card.tile), (current) => ({
        ...current,
        blocker: card.tile,
      }));
    case 'desert-defender':
      return describeDesertDefender(state, seat, card.victim);
    case 'remove-road':
      return describeRemoveRoad(state, seat, card.edge);
    case 'displace-defender':
      return describeDisplaceDefender(state, seat, card.defender);
    case 'sabotage':
      return describeSabotage(state, seat);
    case 'spy':
      return describeSpy(state, seat, card.victim);
    case 'activate-all-defenders':
      return describeActivateAllDefenders(state, seat);
    case 'collect-gifts':
      return describeCollectGifts(state, seat);
  }
}

function selectPlayPhases(state: GameState, card: ProgressCardPlay): readonly Phase[] {
  const isBeforeRoll = card.kind === 'choose-dice' && state.rush === null;
  return isBeforeRoll ? ['roll'] : ['main'];
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function preparePlayProgressCard(
  state: GameState,
  seat: SeatIndex,
  card: ProgressCardPlay,
): Play {
  const turnRefusal = refuseTurnAction(state, seat, selectPlayPhases(state, card));
  if (turnRefusal !== null) return refusePlay(turnRefusal);
  const held = readCount(readCitiesSeat(state, seat).progressCards, card.kind);
  if (held === 0) return refusePlay('card-not-playable');
  const effect = describeCard(state, seat, card);
  return decidePlay(effect.refusal, () => effect.change(returnCardToDeck(state, seat, card.kind)));
}
