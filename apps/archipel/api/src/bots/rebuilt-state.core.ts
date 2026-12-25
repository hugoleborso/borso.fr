import type { EdgeId } from '@domain/board/board.types';
import type { CitiesState } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState, SeatState, SeatTurnFlags } from '@domain/game-state.types';
import { BUILD_COSTS } from '@domain/rules/build-cost.core';
import { countDevelopmentCards } from '@domain/rules/development-card.core';
import { requireSeat } from '@domain/rules/game-access.core';
import { hasCards, readCount } from '@domain/rules/hand.core';
import { countPublicVictoryPoints } from '@domain/rules/victory.core';
import { buildSeatView, projectOwnHand } from '@domain/views/seat-view.core';
import type {
  CitiesPublicState,
  OwnHand,
  SeatPublicState,
  SeatView,
  Viewer,
} from '@domain/views/seat-view.types';
import type { BotPosition } from './bot-position.types';
import { buildPosition } from './bot-position.core';
import { listLegalOfType, readOwnHand, readOwnSeat } from './bot-view.core';
import { estimateDevelopmentDeck, estimateHand } from './hidden-estimate.core';

const SPECTATOR: Viewer = { kind: 'spectator' };

const EMPTY_TURN: SeatTurnFlags = {
  hasPlayedDevelopmentCard: false,
  developmentCardsBought: {},
  hasMovedShip: false,
  shipsPlaced: [],
};

function hasPlayedCardThisTurn(view: SeatView, own: OwnHand): boolean {
  const isHoldingPlayable = (
    ['knight', 'road-building', 'year-of-plenty', 'monopoly'] as const
  ).some(
    (card) =>
      readCount(own.developmentCards, card) > readCount(own.developmentCardsBoughtThisTurn, card),
  );
  return isHoldingPlayable && listLegalOfType(view, 'play-development-card').length === 0;
}

function countFreeRoads(view: SeatView, own: OwnHand): number {
  const hasRoadListed = listLegalOfType(view, 'place-road').length > 0;
  return view.phase !== 'setup' && hasRoadListed && !hasCards(own.hand, BUILD_COSTS.road) ? 1 : 0;
}

function listFreshShips(view: SeatView): EdgeId[] {
  const seat = readOwnSeat(view);
  const moved = new Set(listLegalOfType(view, 'move-ship').map((action) => action.from));
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, since an entry with no seat never passes the own-ship filter
  return (view.sea?.ships ?? [])
    .filter((ship) => ship.seat === seat && !moved.has(ship.edge))
    .map((ship) => ship.edge);
}

function rebuildSeat(view: SeatView, current: SeatPublicState): SeatState {
  const base = {
    seat: current.seat,
    controller: current.controller,
    playedKnights: current.playedKnights,
    supply: current.supply,
  };
  if (current.seat !== readOwnSeat(view)) {
    return {
      ...base,
      hand: estimateHand(view, current.seat),
      developmentCards: {},
      freeRoads: 0,
      thisTurn: EMPTY_TURN,
    };
  }
  const own = readOwnHand(view);
  return {
    ...base,
    hand: own.hand,
    developmentCards: own.developmentCards,
    freeRoads: countFreeRoads(view, own),
    thisTurn: {
      ...EMPTY_TURN,
      hasPlayedDevelopmentCard: hasPlayedCardThisTurn(view, own),
      developmentCardsBought: own.developmentCardsBoughtThisTurn,
      shipsPlaced: listFreshShips(view),
    },
  };
}

function rebuildCities(view: SeatView, cities: CitiesPublicState): CitiesState {
  const seat = readOwnSeat(view);
  const ownCards = readOwnHand(view).progressCards ?? {};
  return {
    ...cities,
    seats: cities.seats.map(({ progressCardCount: _count, ...entry }) => ({
      ...entry,
      progressCards: entry.seat === seat ? ownCards : {},
    })),
    progressDecks: { science: {}, trade: {}, politics: {} },
  };
}

// @FollowsBlueprint core-projection
export function rebuildState(view: SeatView): GameState {
  return {
    revision: view.revision,
    phase: view.phase,
    settings: view.settings,
    board: view.board,
    buildings: view.buildings,
    roads: view.roads,
    blocker: view.blocker,
    seats: view.seats.map((current) => rebuildSeat(view, current)),
    setup: view.setup,
    turn: view.turn,
    rush: view.rush,
    decks: { developmentCards: estimateDevelopmentDeck(view), balancedDice: null },
    bank: view.bank,
    awards: view.awards,
    trades: view.trades,
    declinedTerms: view.declinedTerms,
    pending: view.pending,
    sea:
      view.sea === null ? null : { ...view.sea, hiddenTiles: { terrains: {}, numberTokens: [] } },
    cities: view.cities === null ? null : rebuildCities(view, view.cities),
    deadlines: view.deadlines,
    diceHistory: view.diceHistory,
    winner: view.winner,
  };
}

export function viewStateAs(state: GameState, seat: SeatIndex): SeatView {
  return {
    ...buildSeatView(state, SPECTATOR),
    viewer: { kind: 'seat', seat },
    ownHand: projectOwnHand(state, seat),
  };
}

export function readPositionOfState(state: GameState, seat: SeatIndex): BotPosition {
  const own = requireSeat(state, seat);
  return buildPosition({
    seat,
    board: state.board,
    buildings: state.buildings,
    roads: state.roads,
    ships: state.sea?.ships ?? [],
    cities: state.cities,
    blocker: state.blocker,
    hand: own.hand,
    developmentCards: own.developmentCards,
    playedKnights: own.playedKnights,
    supply: own.supply,
    publicPoints: countPublicVictoryPoints(state, seat),
    developmentDeck: countDevelopmentCards(state.decks.developmentCards),
    seatCount: state.seats.length,
  });
}
