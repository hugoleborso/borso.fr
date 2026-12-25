import { requireAt } from '../board/board-graph.core';
import { generateBoard } from '../board/board-generation.core';
import { readTerrain } from '../board/coast.core';
import { type MapSize, selectMapSize } from '../board/map-recipe.core';
import {
  createCitiesState,
  selectCommodityBank,
  selectDevelopmentDeck,
} from '../cities/cities-setup.core';
import type { GameSettings } from '../game-settings.types';
import type { GameState, SeatState } from '../game-state.types';
import { EVERY_DICE_PAIR } from './dice.core';
import { DEVELOPMENT_DECKS } from './development-card.core';
import { EMPTY_TURN_FLAGS } from './game-access.core';
import { createSeaState } from '../sea/hidden-tile.core';

export const BANK_CARDS_PER_RESOURCE: Readonly<Record<MapSize, number>> = { base: 19, large: 24 };

export const STARTING_SUPPLY: SeatState['supply'] = {
  settlements: 5,
  cities: 4,
  roads: 15,
  ships: 15,
};

function createSeat(seat: number, hasShips: boolean): SeatState {
  return {
    seat,
    controller: { kind: 'human' },
    hand: {},
    developmentCards: {},
    playedKnights: 0,
    supply: { ...STARTING_SUPPLY, ships: hasShips ? STARTING_SUPPLY.ships : 0 },
    freeRoads: 0,
    thisTurn: EMPTY_TURN_FLAGS,
  };
}

// @FollowsBlueprint core-decision
export function createInitialState(settings: GameSettings): GameState {
  const board = generateBoard(settings);
  const size = selectMapSize(settings.seatCount);
  const bankCards = BANK_CARDS_PER_RESOURCE[size];
  const deserts = board.tiles.filter((tile) => readTerrain(tile.face) === 'desert');
  const hasShips = settings.expansions.includes('sea');
  return {
    revision: 0,
    phase: 'lobby',
    settings,
    board,
    buildings: [],
    roads: [],
    blocker: requireAt(deserts, 0).id,
    seats: Array.from({ length: settings.seatCount }, (_, seat) => createSeat(seat, hasShips)),
    setup: null,
    turn: null,
    rush: null,
    decks: {
      developmentCards: selectDevelopmentDeck(settings, DEVELOPMENT_DECKS[size]),
      balancedDice: settings.dice === 'balanced' ? EVERY_DICE_PAIR : null,
    },
    bank: {
      wood: bankCards,
      brick: bankCards,
      wheat: bankCards,
      wool: bankCards,
      ore: bankCards,
      ...selectCommodityBank(settings),
    },
    awards: { longestRoad: null, largestArmy: null },
    trades: [],
    declinedTerms: [],
    pending: [],
    sea: hasShips ? createSeaState(size) : null,
    cities: createCitiesState(settings),
    deadlines: [],
    diceHistory: [],
    winner: null,
  };
}
