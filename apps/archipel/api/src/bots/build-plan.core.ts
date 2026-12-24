import type { Action } from '@domain/action.types';
import { type HandCard, type HandCardCounts, RESOURCES } from '@domain/board/board.types';
import { requireEdge } from '@domain/board/board-graph.core';
import { BUILD_COSTS, type Purchase } from '@domain/rules/build-cost.core';
import { HAND_CARDS, changeCount, readCount } from '@domain/rules/hand.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { BotPosition } from './bot-position.types';
import type { StyleWeights } from './bot-styles.core';
import { selectHighestScore } from './bot-decision.core';
import { listLegalOfType } from './bot-view.core';
import { isFreeSpot, scoreGreedyValue } from './greedy-value.core';

export const MOST_PLAN_TRADES = 2;

const PLAN_TARGETS: readonly Purchase[] = ['city', 'settlement', 'development-card'];

export type Projection = (position: BotPosition, action: Action) => BotPosition;

export interface BuildPlan {
  readonly first: Action;
  readonly value: number;
}

type Rates = ReadonlyMap<HandCard, number>;

function readRates(view: SeatView): Rates {
  return new Map(
    listLegalOfType(view, 'trade-with-bank').flatMap((trade) =>
      HAND_CARDS.filter((card) => readCount(trade.give, card) > 0).map(
        (card) => [card, readCount(trade.give, card)] as const,
      ),
    ),
  );
}

function listOwnSettlements(position: BotPosition): Action[] {
  return position.buildings
    .filter((building) => building.seat === position.seat && building.kind === 'settlement')
    .map((building) => ({ type: 'place-city', vertex: building.vertex }));
}

function listReachableSpots(position: BotPosition): Action[] {
  const vertices = new Set(
    position.roads
      .filter((road) => road.seat === position.seat)
      .flatMap((road) => requireEdge(position.board, road.edge).vertices),
  );
  return [...vertices]
    .filter((vertex) => isFreeSpot(position, vertex))
    .map((vertex) => ({ type: 'place-settlement', vertex }));
}

export function listBuilds(position: BotPosition, target: Purchase): Action[] {
  switch (target) {
    case 'city':
      return position.supply.cities > 0 ? listOwnSettlements(position) : [];
    case 'settlement':
      return position.supply.settlements > 0 ? listReachableSpots(position) : [];
    default:
      return position.developmentDeck > 0 ? [{ type: 'buy-development-card' }] : [];
  }
}

type BankTrade = Extract<Action, { type: 'trade-with-bank' }>;

interface TradeWalk {
  readonly hand: HandCardCounts;
  readonly trades: readonly BankTrade[];
}

function isSameTrade(left: BankTrade, right: BankTrade): boolean {
  return HAND_CARDS.every(
    (card) =>
      readCount(left.give, card) === readCount(right.give, card) &&
      readCount(left.receive, card) === readCount(right.receive, card),
  );
}

function addTrade(walk: TradeWalk, cost: HandCardCounts, rates: Rates): TradeWalk | null {
  const missing = RESOURCES.find(
    (resource) => readCount(walk.hand, resource) < readCount(cost, resource),
  );
  if (missing === undefined) return walk;
  const offer = [...rates]
    .map(([card, rate]) => ({
      card,
      rate,
      spare: readCount(walk.hand, card) - readCount(cost, card) - rate,
    }))
    .toSorted((left, right) => right.spare - left.spare)[0];
  if (offer === undefined) return null;
  return {
    hand: changeCount(changeCount(walk.hand, offer.card, -offer.rate), missing, 1),
    trades: [
      ...walk.trades,
      { type: 'trade-with-bank', give: { [offer.card]: offer.rate }, receive: { [missing]: 1 } },
    ],
  };
}

// @FollowsBlueprint core-decision
export function planTrades(
  hand: HandCardCounts,
  cost: HandCardCounts,
  rates: Rates,
): readonly BankTrade[] | null {
  const walk = Array.from({ length: MOST_PLAN_TRADES + 1 }).reduce<TradeWalk | null>(
    (current) => (current === null ? null : addTrade(current, cost, rates)),
    { hand, trades: [] },
  );
  return walk === null || walk.trades.length > MOST_PLAN_TRADES ? null : walk.trades;
}

export function planBuild(
  view: SeatView,
  position: BotPosition,
  weights: StyleWeights,
  project: Projection,
): BuildPlan | undefined {
  const rates = readRates(view);
  const plans = PLAN_TARGETS.flatMap((target) => {
    const [planned, ...rest] = planTrades(position.hand, BUILD_COSTS[target], rates) ?? [];
    const first = listLegalOfType(view, 'trade-with-bank').find(
      (listed) => planned !== undefined && isSameTrade(listed, planned),
    );
    if (first === undefined) return [];
    return listBuilds(position, target).map((build) => {
      const final = [first, ...rest, build].reduce(project, position);
      return { first, value: scoreGreedyValue(final, weights) };
    });
  });
  return selectHighestScore(plans, (plan) => plan.value);
}
