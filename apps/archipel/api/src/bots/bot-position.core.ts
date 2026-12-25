import type { Action, DevelopmentCardPlay } from '@domain/action.types';
import { type HandCardCounts, RESOURCES } from '@domain/board/board.types';
import { HAND_LIMIT_BONUS_PER_WALL } from '@domain/cities/city-points.core';
import { DEFENDER_COSTS } from '@domain/cities/defender.core';
import { TRACK_COMMODITIES } from '@domain/cities/improvement.core';
import { WALL_COST } from '@domain/cities/city-wall.core';
import { HAND_LIMIT } from '@domain/rules/blocker.core';
import { BUILD_COSTS } from '@domain/rules/build-cost.core';
import { addCards, changeCount, hasCards, readCount, removeCards } from '@domain/rules/hand.core';
import { SHIP_COST } from '@domain/sea/ship.core';
import type { CitiesPublicState, SeatView } from '@domain/views/seat-view.types';
import type { BotPosition } from './bot-position.types';
import type { StyleWeights } from './bot-styles.core';
import { readOwnHand, readOwnPublicState, readOwnSeat } from './bot-view.core';

export const KNIGHT_PLAY_BONUS = 0.5;
export const ROAD_BUILDING_BONUS = 2.0;
export const IMPROVEMENT_VALUE = 4.0;
export const CITY_WALL_VALUE = 1.5;
export const DEFENDER_VALUE = 2.0;
export const PROGRESS_CARD_PLAY_VALUE = 2.0;

interface PositionSource extends Pick<
  BotPosition,
  | 'seat'
  | 'board'
  | 'buildings'
  | 'blocker'
  | 'hand'
  | 'developmentCards'
  | 'playedKnights'
  | 'supply'
  | 'developmentDeck'
> {
  readonly roads: BotPosition['roads'];
  readonly ships: BotPosition['roads'];
  readonly cities: Pick<CitiesPublicState, 'cityWalls' | 'defenders'> | null;
  readonly publicPoints: number;
  readonly seatCount: number;
}

type Network = BotPosition['roads'];

const joinedNetworks = new WeakMap<
  Network,
  { readonly ships: Network; readonly joined: Network }
>();

function joinNetwork(roads: Network, ships: Network): Network {
  if (ships.length === 0) return roads;
  const known = joinedNetworks.get(roads);
  if (known?.ships === ships) return known.joined;
  const joined = [...roads, ...ships];
  joinedNetworks.set(roads, { ships, joined });
  return joined;
}

export function buildPosition(source: PositionSource): BotPosition {
  const { ships, cities, publicPoints, seatCount, ...shared } = source;
  const ownWalls = source.buildings.filter(
    (building) =>
      building.seat === source.seat && (cities?.cityWalls.includes(building.vertex) ?? false),
  ).length;
  return {
    ...shared,
    roads: joinNetwork(source.roads, ships),
    defended: cities?.defenders ?? [],
    victoryPoints: publicPoints + readCount(source.developmentCards, 'victory-point'),
    handLimit: HAND_LIMIT + ownWalls * HAND_LIMIT_BONUS_PER_WALL,
    opponentCount: seatCount - 1,
    bonus: 0,
  };
}

// @FollowsBlueprint core-projection
export function readPosition(view: SeatView): BotPosition {
  const own = readOwnPublicState(view);
  const ownHand = readOwnHand(view);
  return buildPosition({
    seat: readOwnSeat(view),
    board: view.board,
    buildings: view.buildings,
    roads: view.roads,
    ships: view.sea?.ships ?? [],
    cities: view.cities,
    blocker: view.blocker,
    hand: ownHand.hand,
    developmentCards: ownHand.developmentCards,
    playedKnights: own.playedKnights,
    supply: own.supply,
    publicPoints: own.publicVictoryPoints,
    developmentDeck: view.deckCounts.developmentCards,
    seatCount: view.seats.length,
  });
}

function pay(position: BotPosition, cost: HandCardCounts): BotPosition {
  return hasCards(position.hand, cost)
    ? { ...position, hand: removeCards(position.hand, cost) }
    : position;
}

function gain(position: BotPosition, cards: HandCardCounts): BotPosition {
  return { ...position, hand: addCards(position.hand, cards) };
}

function reward(position: BotPosition, bonus: number): BotPosition {
  return { ...position, bonus: position.bonus + bonus };
}

function countOpponentCards(view: SeatView): number {
  const seat = readOwnSeat(view);
  return view.seats
    .filter((current) => current.seat !== seat)
    .reduce((total, current) => total + current.handCount, 0);
}

function projectCard(
  view: SeatView,
  position: BotPosition,
  card: DevelopmentCardPlay,
): BotPosition {
  const spent: BotPosition = {
    ...position,
    developmentCards: changeCount(position.developmentCards, card.kind, -1),
  };
  switch (card.kind) {
    case 'knight':
      return reward({ ...spent, playedKnights: spent.playedKnights + 1 }, KNIGHT_PLAY_BONUS);
    case 'road-building':
      return reward(spent, ROAD_BUILDING_BONUS);
    case 'year-of-plenty':
      return gain(spent, changeCount({ [card.resources[0]]: 1 }, card.resources[1], 1));
    case 'monopoly':
      return gain(spent, {
        [card.resource]: Math.floor(countOpponentCards(view) / RESOURCES.length),
      });
  }
}

function projectSettlement(view: SeatView, position: BotPosition, vertex: number): BotPosition {
  const placed: BotPosition = {
    ...position,
    buildings: [...position.buildings, { vertex, seat: position.seat, kind: 'settlement' }],
    supply: { ...position.supply, settlements: position.supply.settlements - 1 },
    victoryPoints: position.victoryPoints + 1,
  };
  return view.phase === 'setup' ? placed : pay(placed, BUILD_COSTS.settlement);
}

function projectCity(position: BotPosition, vertex: number): BotPosition {
  return pay(
    {
      ...position,
      buildings: position.buildings.map((building) =>
        building.vertex === vertex ? { ...building, kind: 'city' } : building,
      ),
      supply: {
        ...position.supply,
        cities: position.supply.cities - 1,
        settlements: position.supply.settlements + 1,
      },
      victoryPoints: position.victoryPoints + 1,
    },
    BUILD_COSTS.city,
  );
}

function projectLink(
  view: SeatView,
  position: BotPosition,
  edge: number,
  cost: HandCardCounts,
): BotPosition {
  const linked: BotPosition = {
    ...position,
    roads: [...position.roads, { edge, seat: position.seat }],
  };
  return view.phase === 'setup' ? linked : pay(linked, cost);
}

export function readImprovementCost(
  view: SeatView,
  track: keyof typeof TRACK_COMMODITIES,
): HandCardCounts {
  const seat = readOwnSeat(view);
  // Stryker disable next-line OptionalChaining: equivalent mutant, since the city expansion lists every seat
  const level = view.cities?.seats.find((entry) => entry.seat === seat)?.improvements[track] ?? 0;
  return { [TRACK_COMMODITIES[track]]: level + 1 };
}

export function projectAction(
  view: SeatView,
  position: BotPosition,
  action: Action,
  weights: StyleWeights,
): BotPosition {
  switch (action.type) {
    case 'place-settlement':
      return projectSettlement(view, position, action.vertex);
    case 'place-city':
      return projectCity(position, action.vertex);
    case 'place-road':
      return projectLink(view, position, action.edge, BUILD_COSTS.road);
    case 'place-ship':
      return projectLink(view, position, action.edge, SHIP_COST);
    case 'buy-development-card':
      return reward(pay(position, BUILD_COSTS['development-card']), weights.developmentPurchase);
    case 'play-development-card':
      return projectCard(view, position, action.card);
    case 'trade-with-bank':
      return gain(pay(position, action.give), action.receive);
    case 'discard':
      return pay(position, action.cards);
    case 'choose-gold':
      return gain(position, action.resources);
    case 'choose-aqueduct-resource':
      return gain(position, { [action.resource]: 1 });
    case 'improve-city':
      return reward(pay(position, readImprovementCost(view, action.track)), IMPROVEMENT_VALUE);
    case 'build-city-wall':
      return reward(
        { ...pay(position, WALL_COST), handLimit: position.handLimit + HAND_LIMIT_BONUS_PER_WALL },
        CITY_WALL_VALUE,
      );
    case 'build-defender':
      return reward(pay(position, DEFENDER_COSTS.build), DEFENDER_VALUE);
    case 'activate-defender':
      return reward(pay(position, DEFENDER_COSTS.activate), DEFENDER_VALUE);
    case 'promote-defender':
      return reward(pay(position, DEFENDER_COSTS.promote), DEFENDER_VALUE);
    case 'play-progress-card':
      return reward(position, PROGRESS_CARD_PLAY_VALUE);
    default:
      return position;
  }
}
