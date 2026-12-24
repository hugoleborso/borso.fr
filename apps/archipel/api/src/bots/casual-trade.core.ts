import type { HandCardCounts } from '@domain/board/board.types';
import { IMPROVEMENT_TRACKS } from '@domain/cities/cities.types';
import { TOP_IMPROVEMENT_LEVEL } from '@domain/cities/improvement.core';
import type { BotStyle } from '@domain/game-settings.types';
import type { TradeAnswer } from '@domain/game-state.types';
import { BUILD_COSTS, type Purchase } from '@domain/rules/build-cost.core';
import {
  HAND_CARDS,
  addCards,
  countCards,
  hasCards,
  readCount,
  removeCards,
} from '@domain/rules/hand.core';
import type { TradeTerms } from '@domain/rules/trade.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { readImprovementCost, readPosition } from './bot-position.core';
import type { BotPosition } from './bot-position.types';
import { answerByValue } from './bot-trade.core';
import { listBuilds } from './build-plan.core';

export const GENEROUS_RATE = 2;

const NEXT_PURCHASES: readonly Purchase[] = ['city', 'settlement', 'development-card'];

function listNextCosts(position: BotPosition): HandCardCounts[] {
  return NEXT_PURCHASES.filter((purchase) => listBuilds(position, purchase).length > 0).map(
    (purchase) => BUILD_COSTS[purchase],
  );
}

function listImprovementCosts(view: SeatView, position: BotPosition): HandCardCounts[] {
  const hasCity = position.buildings.some(
    (building) => building.seat === position.seat && building.kind === 'city',
  );
  if (view.cities === null || !hasCity) return [];
  return IMPROVEMENT_TRACKS.map((track) => readImprovementCost(view, track)).filter(
    (cost) => countCards(cost) <= TOP_IMPROVEMENT_LEVEL,
  );
}

function listCosts(view: SeatView, position: BotPosition): HandCardCounts[] {
  return [...listNextCosts(position), ...listImprovementCosts(view, position)];
}

function isBreakingPurchase(
  costs: readonly HandCardCounts[],
  hand: HandCardCounts,
  traded: HandCardCounts,
): boolean {
  const best = costs.findIndex((cost) => hasCards(hand, cost));
  const isCompletingBetter = costs.slice(0, best).some((cost) => hasCards(traded, cost));
  return (
    !isCompletingBetter && costs.some((cost) => hasCards(hand, cost) && !hasCards(traded, cost))
  );
}

function countMissing(hand: HandCardCounts, cost: HandCardCounts): number {
  return HAND_CARDS.reduce(
    (total, card) => total + Math.max(0, readCount(cost, card) - readCount(hand, card)),
    0,
  );
}

function isServingNextPurchase(position: BotPosition, { give, receive }: TradeTerms): boolean {
  const { hand } = position;
  const next = listNextCosts(position)
    .filter((cost) => !hasCards(hand, cost))
    .toSorted((left, right) => countMissing(hand, left) - countMissing(hand, right))[0];
  if (next === undefined) return false;
  const missing = countMissing(hand, next);
  return (
    countMissing(addCards(hand, give), next) < missing &&
    countMissing(removeCards(hand, receive), next) === missing
  );
}

// @FollowsBlueprint core-decision
export function answerCasually(
  view: SeatView,
  terms: TradeTerms,
  style: BotStyle,
): TradeAnswer['kind'] {
  const position = readPosition(view);
  const { hand } = position;
  const traded = addCards(removeCards(hand, terms.receive), terms.give);
  if (isBreakingPurchase(listCosts(view, position), hand, traded)) return 'refuse';
  const given = countCards(terms.receive);
  const received = countCards(terms.give);
  const isEasy =
    received >= GENEROUS_RATE * given ||
    (received >= given && isServingNextPurchase(position, terms));
  return isEasy ? 'accept' : answerByValue(view, terms, style);
}
