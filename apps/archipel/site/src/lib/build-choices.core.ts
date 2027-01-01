import type { ActionType } from '@domain/action.types';
import type { HandCardCounts } from '@domain/board/board.types';
import { WALL_COST, WALLS_PER_SEAT } from '@domain/cities/city-wall.core';
import { DEFENDER_COSTS } from '@domain/cities/defender.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { BUILD_COSTS, type Purchase } from '@domain/rules/build-cost.core';
import { SHIP_COST } from '@domain/sea/ship.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { selectOwnSeat } from './game-screen.core';
import { type PriceCardState, projectPrice } from './missing-cards.core';

export type BuildChoice = Purchase | 'ship' | 'city-wall' | 'defender';

export interface BuildTileState {
  readonly choice: BuildChoice;
  readonly concept: ShownConcept;
  readonly price: readonly PriceCardState[];
  readonly isAvailable: boolean;
  readonly left: number | null;
}

export const BUILD_ACTIONS: Readonly<Record<BuildChoice, readonly ActionType[]>> = {
  road: ['place-road'],
  ship: ['place-ship', 'move-ship'],
  settlement: ['place-settlement'],
  city: ['place-city'],
  'development-card': ['buy-development-card'],
  'city-wall': ['build-city-wall'],
  defender: [
    'build-defender',
    'activate-defender',
    'promote-defender',
    'move-defender',
    'displace-defender',
    'chase-blocker',
  ],
};

export const BUILD_CONCEPTS: Readonly<Record<BuildChoice, ShownConcept>> = {
  road: 'action.place-road',
  ship: 'action.place-ship',
  settlement: 'action.place-settlement',
  city: 'action.place-city',
  'development-card': 'action.buy-development-card',
  'city-wall': 'action.build-city-wall',
  defender: 'action.build-defender',
};

const PAID_ACTIONS: Readonly<Record<BuildChoice, ActionType>> = {
  road: 'place-road',
  ship: 'place-ship',
  settlement: 'place-settlement',
  city: 'place-city',
  'development-card': 'buy-development-card',
  'city-wall': 'build-city-wall',
  defender: 'build-defender',
};

const BUILD_PRICES: Readonly<Record<BuildChoice, HandCardCounts>> = {
  ...BUILD_COSTS,
  ship: SHIP_COST,
  'city-wall': WALL_COST,
  defender: DEFENDER_COSTS.build,
};

// @FollowsBlueprint core-view-projection
export function listBuildChoices(view: SeatView): BuildChoice[] {
  const hasSea = view.sea !== null;
  const hasCities = view.cities !== null;
  return [
    'road',
    ...(hasSea ? (['ship'] as const) : []),
    'settlement',
    'city',
    ...(hasCities ? (['city-wall', 'defender'] as const) : (['development-card'] as const)),
  ];
}

function countOwnWalls(view: SeatView, own: SeatIndex | null): number {
  // Stryker disable next-line OptionalChaining: equivalent mutant, the city wall is listed only when the city expansion is on, so the walls are never read without it.
  const walls = new Set(view.cities?.cityWalls);
  return view.buildings.filter((building) => building.seat === own && walls.has(building.vertex))
    .length;
}

function readLeft(view: SeatView, own: SeatIndex | null, choice: BuildChoice): number | null {
  const supply = view.seats.find((seat) => seat.seat === own)?.supply;
  if (supply === undefined) return null;
  switch (choice) {
    case 'road':
      return supply.roads;
    case 'ship':
      return supply.ships;
    case 'settlement':
      return supply.settlements;
    case 'city':
      return supply.cities;
    case 'development-card':
      return view.deckCounts.developmentCards;
    case 'city-wall':
      return WALLS_PER_SEAT - countOwnWalls(view, own);
    case 'defender':
      return null;
  }
}

function readPrice(
  choice: BuildChoice,
  hand: HandCardCounts,
  legalTypes: ReadonlySet<ActionType>,
): PriceCardState[] {
  const price = projectPrice(BUILD_PRICES[choice], hand);
  const isFree = legalTypes.has(PAID_ACTIONS[choice]) && price.some(({ isHeld }) => !isHeld);
  return isFree ? [] : price;
}

export function projectBuildTiles(view: SeatView): BuildTileState[] {
  const own = selectOwnSeat(view);
  const hand = view.ownHand?.hand ?? {};
  const legalTypes = new Set(view.legalActions.map((action) => action.type));
  return listBuildChoices(view).map((choice) => ({
    choice,
    concept: BUILD_CONCEPTS[choice],
    price: readPrice(choice, hand, legalTypes),
    isAvailable:
      view.phase !== 'setup' && BUILD_ACTIONS[choice].some((type) => legalTypes.has(type)),
    left: readLeft(view, own, choice),
  }));
}

export interface BuildRowState extends BuildTileState {
  readonly isPlannable: boolean;
  readonly isPressable: boolean;
}

export function projectBuildRows(
  view: SeatView,
  canPlan: (choice: BuildChoice) => boolean,
): BuildRowState[] {
  return projectBuildTiles(view).map((tile) => {
    const isPlannable = canPlan(tile.choice);
    return { ...tile, isPlannable, isPressable: tile.isAvailable || isPlannable };
  });
}
