import type { VertexId } from '@domain/board/board.types';
import { requireAt, requireVertex } from '@domain/board/board-graph.core';
import { MERCHANT_POINTS, POINTS_PER_METROPOLIS } from '@domain/cities/city-points.core';
import { IMPROVEMENT_TRACKS, type ImprovementTrack } from '@domain/cities/cities.types';
import { METROPOLIS_LEVEL, TOP_IMPROVEMENT_LEVEL } from '@domain/cities/improvement.core';
import { BANK_GIFT_CARDS, FREE_ROADS } from '@domain/cities/progress-card.core';
import { listBlockersBeside } from '@domain/combinations/sea-with-cities.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { LONGEST_ROAD_MINIMUM } from '@domain/rules/award.core';
import { BUILD_COSTS } from '@domain/rules/build-cost.core';
import { DEVELOPMENT_DECKS } from '@domain/rules/development-card.core';
import { countCards, readCount } from '@domain/rules/hand.core';
import { refuseSettlementSpot } from '@domain/rules/placement.core';
import { POINTS_PER_AWARD } from '@domain/rules/victory.core';
import { findIslandOfVertex } from '@domain/sea/island.core';
import { ISLAND_BONUS_POINTS, listShipEdges } from '@domain/sea/sea-access.core';
import type { CitiesPublicState, SeatView } from '@domain/views/seat-view.types';
import { readPublicState } from './bot-view.core';
import { canTakeLargestArmy } from './casual-bot.core';
import {
  findFewestLinksToLength,
  listLinkEdges,
  measureLinksToVertices,
  readNetwork,
} from './road-reach.core';

const LINK_CARDS = countCards(BUILD_COSTS.road);
const SETTLEMENT_CARDS = countCards(BUILD_COSTS.settlement);
const CITY_CARDS = countCards(BUILD_COSTS.city);
const DEVELOPMENT_CARD_CARDS = countCards(BUILD_COSTS['development-card']);
const VICTORY_POINT_CARDS = readCount(DEVELOPMENT_DECKS.base, 'victory-point');
const PLENTY_CARDS = 2;
const LINKS_A_CUT_NEEDS = 2;

interface HeldCardGain {
  readonly points: number;
  readonly cards: number;
  readonly links: number;
}

interface Purchase {
  readonly cost: number;
  readonly points: number;
}

interface Spot {
  readonly links: number;
  readonly island: number | null;
}

interface TurnReach {
  readonly linksToLongestRoad: number | null;
  readonly spots: readonly Spot[];
  readonly metropolises: readonly Purchase[];
}

function listDevelopmentGains(view: SeatView, seat: SeatIndex): HeldCardGain[] {
  const held = readPublicState(view, seat).developmentCardCount;
  const untouched = { points: Math.min(held, VICTORY_POINT_CARDS), cards: 0, links: 0 };
  if (held === 0) return [untouched];
  const others = Math.min(held - 1, VICTORY_POINT_CARDS);
  const army = canTakeLargestArmy(view, seat) ? POINTS_PER_AWARD : 0;
  return [
    untouched,
    { points: others + army, cards: 0, links: 0 },
    { points: others, cards: PLENTY_CARDS, links: 0 },
    { points: others, cards: 0, links: FREE_ROADS },
  ];
}

function listProgressGains(view: SeatView, seat: SeatIndex): HeldCardGain[] {
  const own = view.cities?.seats.find((entry) => entry.seat === seat);
  const held = own?.progressCardCount ?? 0;
  const canDrawMerchant = own !== undefined && own.improvements.trade > 0;
  const hasMerchant = view.cities?.merchant?.seat === seat;
  const cardsEach = Math.max(BANK_GIFT_CARDS, view.seats.length - 1);
  return [0, 1]
    .flatMap((merchants) => [0, 1].map((roads) => ({ merchants, roads })))
    .filter(
      ({ merchants, roads }) =>
        merchants + roads <= held && (merchants === 0 || (canDrawMerchant && !hasMerchant)),
    )
    .map(({ merchants, roads }) => ({
      points: merchants === 1 ? MERCHANT_POINTS : 0,
      links: roads * FREE_ROADS,
      cards: (held - merchants - roads) * cardsEach,
    }));
}

function priceMetropolis(
  cities: CitiesPublicState,
  seat: SeatIndex,
  track: ImprovementTrack,
): number | null {
  const holder = cities.metropolises.find((metropolis) => metropolis.track === track)?.seat;
  if (holder === seat) return null;
  const readLevel = (current: SeatIndex): number =>
    requireAt(cities.seats, current).improvements[track];
  const goal = holder === undefined ? METROPOLIS_LEVEL : readLevel(holder) + 1;
  if (goal > TOP_IMPROVEMENT_LEVEL) return null;
  return Array.from({ length: goal }, (_, index) => index + 1)
    .filter((level) => level > readLevel(seat))
    .reduce((cost, level) => cost + level, 0);
}

function listMetropolises(view: SeatView, seat: SeatIndex): Purchase[] {
  const { cities } = view;
  if (cities === null) return [];
  return IMPROVEMENT_TRACKS.flatMap((track) => {
    const cost = priceMetropolis(cities, seat, track);
    return cost === null ? [] : [{ cost, points: POINTS_PER_METROPOLIS }];
  });
}

function listSpots(
  view: SeatView,
  seat: SeatIndex,
  linksTo: ReadonlyMap<VertexId, number>,
): (Spot & { readonly vertex: VertexId })[] {
  const settled = new Set(
    view.buildings
      .filter((building) => building.seat === seat)
      .map((building) => findIslandOfVertex(view.board, building.vertex)),
  );
  return [...linksTo]
    .filter(([vertex]) => refuseSettlementSpot(view, vertex) === null)
    .map(([vertex, links]) => {
      const island = view.sea === null ? null : findIslandOfVertex(view.board, vertex);
      return { vertex, links, island: settled.has(island) ? null : island };
    });
}

function listCuttingCorners(
  view: SeatView,
  spots: readonly { readonly vertex: VertexId }[],
  linksTo: ReadonlyMap<VertexId, number>,
): VertexId[] {
  const built = new Set(view.buildings.map((building) => building.vertex));
  return view.cities === null
    ? spots.map(({ vertex }) => vertex)
    : [...linksTo.keys()].filter((vertex) => !built.has(vertex));
}

function countCardsADefenderSteals(view: SeatView, seat: SeatIndex): number {
  const defenders = view.cities?.defenders ?? [];
  const canChase = defenders.some(
    (defender) =>
      defender.seat === seat &&
      defender.isActive &&
      listBlockersBeside(view, defender.vertex).length > 0,
  );
  return canChase ? 1 : 0;
}

function measureRoadToBeat(
  view: SeatView,
  seat: SeatIndex,
  cuttingCorners: readonly VertexId[],
): number {
  const uncut = view.seats
    .filter((current) => current.seat !== seat)
    .filter((rival) => {
      const links = new Set(listLinkEdges(view, rival.seat));
      return !cuttingCorners.some(
        (vertex) =>
          requireVertex(view.board, vertex).edges.filter((edge) => links.has(edge)).length >=
          LINKS_A_CUT_NEEDS,
      );
    });
  return Math.max(LONGEST_ROAD_MINIMUM - 1, ...uncut.map((rival) => rival.roadLength));
}

function readTurnReach(view: SeatView, seat: SeatIndex, mostLinks: number): TurnReach {
  const network = readNetwork(view, seat);
  const linksTo = measureLinksToVertices(network, mostLinks);
  const spots = listSpots(view, seat, linksTo);
  const length = measureRoadToBeat(view, seat, listCuttingCorners(view, spots, linksTo)) + 1;
  return {
    linksToLongestRoad:
      view.awards.longestRoad === seat ? null : findFewestLinksToLength(network, length, mostLinks),
    spots,
    metropolises: listMetropolises(view, seat),
  };
}

function repeat(count: number, purchase: Purchase): Purchase[] {
  return Array.from({ length: count }, () => purchase);
}

function listPurchases(
  view: SeatView,
  seat: SeatIndex,
  reach: TurnReach,
  links: number,
  cards: number,
): Purchase[] {
  const { supply } = readPublicState(view, seat);
  const spots = reach.spots.filter((spot) => spot.links <= links);
  const settlements = Math.min(
    spots.length,
    spots.filter((spot) => spot.links === 0).length + links,
    supply.settlements + Math.floor(cards / CITY_CARDS),
  );
  const islands = new Set(spots.flatMap(({ island }) => (island === null ? [] : [island]))).size;
  const upgradable = view.buildings.filter(
    (building) => building.seat === seat && building.kind === 'settlement',
  ).length;
  const cities = Math.min(supply.cities, upgradable + settlements);
  const drawn = Math.min(view.deckCounts.developmentCards, VICTORY_POINT_CARDS);
  return [
    ...Array.from({ length: settlements }, (_, index) => ({
      cost: SETTLEMENT_CARDS,
      points: index < islands ? 1 + ISLAND_BONUS_POINTS : 1,
    })),
    ...repeat(cities, { cost: CITY_CARDS, points: 1 }),
    ...repeat(drawn, { cost: DEVELOPMENT_CARD_CARDS, points: 1 }),
    ...reach.metropolises,
  ];
}

function countMostPointsFor(purchases: readonly Purchase[], cards: number): number {
  const none = Array.from({ length: cards + 1 }, () => 0);
  const best = purchases.reduce(
    (points, purchase) =>
      points.map((held, spent) =>
        Math.max(
          held,
          (points[spent - purchase.cost] ?? Number.NEGATIVE_INFINITY) + purchase.points,
        ),
      ),
    none,
  );
  return requireAt(best, cards);
}

// @FollowsBlueprint core-decision
export function countMostPointsInATurn(view: SeatView, seat: SeatIndex, handCount: number): number {
  const { supply } = readPublicState(view, seat);
  const ships = listShipEdges(view, seat).length;
  const held = handCount + countCardsADefenderSteals(view, seat);
  const openings = listDevelopmentGains(view, seat).flatMap((played) =>
    listProgressGains(view, seat).map((progress) => ({
      points: played.points + progress.points,
      cards: held + played.cards + progress.cards,
      links: played.links + progress.links + Math.min(ships, 1),
    })),
  );
  const pieces = supply.roads + supply.ships + Math.min(ships, 1);
  const countLinks = ({ cards, links }: HeldCardGain): number =>
    Math.min(pieces, links + Math.floor(cards / LINK_CARDS));
  const reach = readTurnReach(view, seat, Math.max(...openings.map(countLinks)));
  return Math.max(
    ...openings.flatMap((opening) =>
      Array.from({ length: countLinks(opening) + 1 }, (_, links) => {
        const cards = opening.cards - LINK_CARDS * Math.max(0, links - opening.links);
        const hasRoad = reach.linksToLongestRoad !== null && links >= reach.linksToLongestRoad;
        return (
          opening.points +
          (hasRoad ? POINTS_PER_AWARD : 0) +
          countMostPointsFor(listPurchases(view, seat, reach, links, cards), cards)
        );
      }),
    ),
  );
}

export function canWinInATurn(view: SeatView, seat: SeatIndex, handCount: number): boolean {
  const points = readPublicState(view, seat).publicVictoryPoints;
  return points + countMostPointsInATurn(view, seat, handCount) >= view.settings.pointTarget;
}
