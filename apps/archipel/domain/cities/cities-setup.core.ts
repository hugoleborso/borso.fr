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
    'choose-dice': 2,
    'swap-number-tokens': 2,
    'cheaper-improvement': 2,
    'free-city-wall': 1,
    'double-wheat': 2,
    'cheaper-city': 2,
    'double-ore': 2,
    'free-roads': 2,
    'free-promotions': 2,
    'science-victory-point': 1,
  },
  trade: {
    'forced-exchange': 2,
    'take-from-leader': 2,
    'place-merchant': 6,
    'cheap-trades': 2,
    'resource-levy': 3,
    'commodity-levy': 3,
  },
  politics: {
    'blocker-sweep': 3,
    'desert-defender': 2,
    'remove-road': 2,
    'displace-defender': 2,
    sabotage: 2,
    spy: 3,
    'activate-all-defenders': 3,
    'collect-gifts': 2,
    'politics-victory-point': 1,
  },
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
    chosenDice: null,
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
