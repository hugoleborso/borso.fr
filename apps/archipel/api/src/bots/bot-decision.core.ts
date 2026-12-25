import { type RandomDraw, shuffleWithDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import type { HandCard, HandCardCounts, TileId, VertexId } from '@domain/board/board.types';
import { DEFENDER_STRENGTH } from '@domain/cities/cities-access.core';
import { requireEdge, requireTile, requireVertex } from '@domain/board/board-graph.core';
import { countPips } from '@domain/board/harvest-score.core';
import type { BotStyle, SeatIndex } from '@domain/game-settings.types';
import { HAND_CARDS, changeCount, readCount } from '@domain/rules/hand.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { projectAction, readPosition } from './bot-position.core';
import type { BotPosition } from './bot-position.types';
import { STYLE_WEIGHTS, type StyleWeights } from './bot-styles.core';
import { readOwnHand, readOwnSeat } from './bot-view.core';
import { scoreGreedyValue, scoreSpot } from './greedy-value.core';

const LEVEL_OF_BUILDING = { settlement: 1, city: 2 } as const;
export const LEADER_SHARE = 2;
const OWN_LOSS_SHARE = 3;

// @FollowsBlueprint core-decision
export function pickAtRandom<TItem>(items: readonly TItem[], draw: RandomDraw): TItem | undefined {
  return items[Math.floor(draw() * items.length)];
}

function listCards(hand: HandCardCounts): HandCard[] {
  return HAND_CARDS.flatMap((card) => Array.from({ length: readCount(hand, card) }, () => card));
}

function countCardList(cards: readonly HandCard[]): HandCardCounts {
  return cards.reduce<HandCardCounts>((counts, card) => changeCount(counts, card, 1), {});
}

export function discardAtRandom(view: SeatView, count: number, draw: RandomDraw): HandCardCounts {
  return countCardList(shuffleWithDraw(listCards(readOwnHand(view).hand), draw).slice(0, count));
}

export type Projector = (
  view: SeatView,
  position: BotPosition,
  action: Action,
  weights: StyleWeights,
) => BotPosition;

export function discardByValue(
  view: SeatView,
  count: number,
  style: BotStyle,
  project: Projector,
): HandCardCounts {
  const weights = STYLE_WEIGHTS[style];
  const start = readPosition(view);
  const kept = Array.from({ length: count }).reduce<typeof start>((position) => {
    const options = HAND_CARDS.filter((card) => readCount(position.hand, card) > 0).map((card) =>
      project(view, position, { type: 'discard', cards: { [card]: 1 } }, weights),
    );
    return options.reduce((best, option) =>
      scoreGreedyValue(option, weights) > scoreGreedyValue(best, weights) ? option : best,
    );
  }, start);
  return HAND_CARDS.reduce<HandCardCounts>(
    (discarded, card) =>
      changeCount(discarded, card, readCount(start.hand, card) - readCount(kept.hand, card)),
    {},
  );
}

export function readLeader(view: SeatView): SeatIndex | undefined {
  const seat = readOwnSeat(view);
  // Stryker disable next-line OptionalChaining: equivalent mutant, since a game seats at least two players
  return view.seats
    .filter((current) => current.seat !== seat)
    .toSorted(
      (left, right) =>
        right.publicVictoryPoints - left.publicVictoryPoints || right.handCount - left.handCount,
    )[0]?.seat;
}

export function scoreBlockerTile(view: SeatView, tile: TileId, leaderShare: number): number {
  const seat = readOwnSeat(view);
  const leader = readLeader(view);
  const pips = countPips(requireTile(view.board, tile).face);
  return view.buildings
    .filter((building) => requireVertex(view.board, building.vertex).tiles.includes(tile))
    .reduce((score, building) => {
      const level = LEVEL_OF_BUILDING[building.kind] * pips;
      if (building.seat === seat) return score - OWN_LOSS_SHARE * level;
      return score + (building.seat === leader ? leaderShare * level : level);
    }, 0);
}

function scorePirateTile(view: SeatView, tile: TileId): number {
  const seat = readOwnSeat(view);
  return (view.sea?.ships ?? [])
    .filter((ship) => requireEdge(view.board, ship.edge).tiles.includes(tile))
    .reduce((score, ship) => score + (ship.seat === seat ? -1 : 1), 0);
}

function scoreHandChange(view: SeatView, cards: HandCardCounts, sign: 1 | -1, style: BotStyle) {
  const position = readPosition(view);
  const hand = HAND_CARDS.reduce(
    (changed, card) => changeCount(changed, card, sign * readCount(cards, card)),
    position.hand,
  );
  return scoreGreedyValue({ ...position, hand }, STYLE_WEIGHTS[style]);
}

function scoreDeserter(view: SeatView, vertex: VertexId): number {
  const defender = view.cities?.defenders.find((candidate) => candidate.vertex === vertex);
  return defender === undefined ? 0 : -DEFENDER_STRENGTH[defender.level];
}

export function scoreOption(view: SeatView, option: Action, style: BotStyle): number {
  switch (option.type) {
    case 'give-cards':
      return scoreHandChange(view, option.cards, -1, style);
    case 'take-cards':
      return scoreHandChange(view, option.cards, 1, style);
    case 'give-commodity':
      return option.commodity === null
        ? 0
        : scoreHandChange(view, { [option.commodity]: 1 }, -1, style);
    case 'remove-defender':
      return scoreDeserter(view, option.vertex);
    case 'move-blocker':
      return option.blocker === 'pirate'
        ? scorePirateTile(view, option.tile)
        : scoreBlockerTile(view, option.tile, LEADER_SHARE);
    case 'steal': {
      const victim = view.seats.find((current) => current.seat === option.victim);
      return victim === undefined
        ? 0
        : victim.publicVictoryPoints * view.seats.length + victim.handCount;
    }
    case 'choose-pillaged-city':
      return -scoreSpot(view.board, option.vertex, STYLE_WEIGHTS[style]);
    case 'relocate-defender':
      return option.to === null ? 0 : 1;
    default:
      return scoreGreedyValue(
        projectAction(view, readPosition(view), option, STYLE_WEIGHTS[style]),
        STYLE_WEIGHTS[style],
      );
  }
}

export function selectHighestScore<TItem>(
  items: readonly TItem[],
  scoreOf: (item: TItem) => number,
): TItem | undefined {
  return items
    .map((item) => ({ item, score: scoreOf(item) }))
    .reduce<{ item: TItem; score: number } | undefined>(
      (best, entry) => (best === undefined || entry.score > best.score ? entry : best),
      undefined,
    )?.item;
}

export function chooseOptionByValue(
  view: SeatView,
  options: readonly Action[],
  style: BotStyle,
): Action | undefined {
  return selectHighestScore(options, (option) => scoreOption(view, option, style));
}
