import type { HandCardCounts } from '../board/board.types';
import type { DevelopmentCardCounts } from '../game-state.types';
import type { GameSettings } from '../game-settings.types';
import type {
  CitiesSeatState,
  CitiesState,
  EventDieFace,
  ImprovementTrack,
  ProgressCardCounts,
} from './cities.types';

export const PROGRESS_DECKS: Readonly<Record<ImprovementTrack, ProgressCardCounts>> = {
  science: {
    'double-wheat': 2,
    'double-ore': 2,
    'free-roads': 2,
    'free-city-wall': 1,
    'science-victory-point': 1,
  },
  trade: { 'resource-levy': 3, 'commodity-levy': 3 },
  politics: { 'activate-all-defenders': 3, 'blocker-sweep': 3, 'politics-victory-point': 1 },
};

export const COMMODITY_BANK: HandCardCounts = { paper: 12, cloth: 12, coin: 12 };

export const EVENT_DIE_SIDES: readonly EventDieFace[] = [
  'barbarians',
  'barbarians',
  'barbarians',
  'science',
  'trade',
  'politics',
];

function createCitiesSeat(seat: number): CitiesSeatState {
  return {
    seat,
    improvements: { science: 0, trade: 0, politics: 0 },
    progressCards: {},
    progressVictoryPoints: 0,
    defenderOfTheRealmPoints: 0,
    cheapTradeCard: null,
  };
}

function hasCities(settings: GameSettings): boolean {
  return settings.expansions.includes('cities');
}

// @FollowsBlueprint core-decision
export function createCitiesState(settings: GameSettings): CitiesState | null {
  if (!hasCities(settings)) return null;
  return {
    barbarianPosition: 0,
    barbarianAttacks: 0,
    seats: Array.from({ length: settings.seatCount }, (_, seat) => createCitiesSeat(seat)),
    defenders: [],
    cityWalls: [],
    metropolises: [],
    merchant: null,
    progressDecks: PROGRESS_DECKS,
  };
}

export function selectCommodityBank(settings: GameSettings): HandCardCounts {
  return hasCities(settings) ? COMMODITY_BANK : {};
}

export function selectDevelopmentDeck(
  settings: GameSettings,
  deck: DevelopmentCardCounts,
): DevelopmentCardCounts {
  return hasCities(settings) ? {} : deck;
}
