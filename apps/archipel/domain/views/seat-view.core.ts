import { TERRAINS } from '../board/board.types';
import { countBarbarianStrength } from '../cities/barbarian.core';
import { countActiveStrength, readCitiesSeat } from '../cities/cities-access.core';
import { selectBestHarvestSpots, scoreHarvest } from '../board/harvest-score.core';
import {
  type CitiesState,
  IMPROVEMENT_TRACKS,
  PROGRESS_CARDS,
  type ProgressCardCounts,
} from '../cities/cities.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, SeatState } from '../game-state.types';
import { measureLongestRoad } from '../rules/award.core';
import { countDevelopmentCards } from '../rules/development-card.core';
import { requireSeat } from '../rules/game-access.core';
import { countCards, readCount } from '../rules/hand.core';
import { refuseSettlementSpot } from '../rules/placement.core';
import { listLegalActions } from '../rules/legal-actions.core';
import { selectSetupSeat } from '../rules/setup.core';
import { countPublicVictoryPoints, countVictoryPoints } from '../rules/victory.core';
import type { SeaState } from '../sea/sea.types';
import type {
  CitiesPublicState,
  DeckCounts,
  HarvestHint,
  OwnHand,
  Peek,
  SeaPublicState,
  SeatPublicState,
  SeatView,
  Viewer,
} from './seat-view.types';

function projectSeat(state: GameState, current: SeatState): SeatPublicState {
  return {
    seat: current.seat,
    controller: current.controller,
    handCount: countCards(current.hand),
    developmentCardCount: countDevelopmentCards(current.developmentCards),
    playedKnights: current.playedKnights,
    roadLength: measureLongestRoad(state, current.seat),
    supply: current.supply,
    publicVictoryPoints:
      state.phase === 'finished'
        ? countVictoryPoints(state, current.seat)
        : countPublicVictoryPoints(state, current.seat),
  };
}

function countProgressCards(cards: ProgressCardCounts): number {
  return IMPROVEMENT_TRACKS.flatMap((track) => PROGRESS_CARDS[track]).reduce(
    (total, card) => total + readCount(cards, card),
    0,
  );
}

function projectPeek(state: GameState, seat: SeatIndex): Peek | null {
  const decision = state.pending.find((pending) => pending.seat === seat);
  switch (decision?.kind) {
    case 'take-cards':
      return { kind: 'hand', seat: decision.from, cards: requireSeat(state, decision.from).hand };
    case 'take-progress-card':
      return {
        kind: 'progress-cards',
        seat: decision.from,
        cards: readCitiesSeat(state, decision.from).progressCards,
      };
    default:
      return null;
  }
}

export function projectOwnHand(state: GameState, seat: SeatIndex): OwnHand {
  const current = requireSeat(state, seat);
  const citiesSeat = state.cities?.seats.find((entry) => entry.seat === seat);
  return {
    hand: current.hand,
    developmentCards: current.developmentCards,
    developmentCardsBoughtThisTurn: current.thisTurn.developmentCardsBought,
    progressCards: citiesSeat?.progressCards ?? null,
    peek: projectPeek(state, seat),
  };
}

function projectDeckCounts(state: GameState): DeckCounts {
  const { cities, sea } = state;
  return {
    developmentCards: countDevelopmentCards(state.decks.developmentCards),
    balancedDice: state.decks.balancedDice?.length ?? null,
    progressCards:
      cities === null
        ? null
        : {
            science: countProgressCards(cities.progressDecks.science),
            trade: countProgressCards(cities.progressDecks.trade),
            politics: countProgressCards(cities.progressDecks.politics),
          },
    hiddenTiles:
      sea === null
        ? null
        : TERRAINS.reduce(
            (total, terrain) => total + readCount(sea.hiddenTiles.terrains, terrain),
            0,
          ),
  };
}

function projectSea(sea: SeaState): SeaPublicState {
  return { ships: sea.ships, pirate: sea.pirate, islandBonuses: sea.islandBonuses };
}

function projectCities(state: GameState, cities: CitiesState): CitiesPublicState {
  return {
    barbarianPosition: cities.barbarianPosition,
    barbarianStrength: countBarbarianStrength(state),
    barbarianAttacks: cities.barbarianAttacks,
    defenders: cities.defenders,
    cityWalls: cities.cityWalls,
    metropolises: cities.metropolises,
    merchant: cities.merchant,
    chosenDice: cities.chosenDice,
    seats: cities.seats.map((entry) => ({
      seat: entry.seat,
      improvements: entry.improvements,
      progressCardCount: countProgressCards(entry.progressCards),
      progressVictoryPoints: entry.progressVictoryPoints,
      defenderOfTheRealmPoints: entry.defenderOfTheRealmPoints,
      cheapTradeCard: entry.cheapTradeCard,
      activeStrength: countActiveStrength({ cities }, entry.seat),
    })),
  };
}

function listHarvestHints(state: GameState, seat: SeatIndex): HarvestHint[] {
  if (state.setup?.awaiting !== 'settlement' || selectSetupSeat(state) !== seat) return [];
  const corners = state.board.vertices
    .filter((vertex) => refuseSettlementSpot(state, vertex.id) === null)
    .map((vertex) => vertex.id);
  const best = new Set(selectBestHarvestSpots(state.board, corners));
  return corners.map((vertex) => ({
    vertex,
    score: scoreHarvest(state.board, vertex),
    isBest: best.has(vertex),
  }));
}

type SeatParts = Pick<SeatView, 'ownHand' | 'legalActions' | 'harvestHints'>;

const NO_SEAT_PARTS: SeatParts = { ownHand: null, legalActions: [], harvestHints: [] };

// @FollowsBlueprint core-view-hiding-what-only-one-reader-may-see
export function buildSeatView(
  state: GameState,
  viewer: Viewer,
  connectedSeats: readonly SeatIndex[] = [],
): SeatView {
  const seatParts: SeatParts =
    viewer.kind === 'seat'
      ? {
          ownHand: projectOwnHand(state, viewer.seat),
          legalActions: listLegalActions(state, viewer.seat),
          harvestHints: listHarvestHints(state, viewer.seat),
        }
      : NO_SEAT_PARTS;
  return {
    viewer,
    revision: state.revision,
    phase: state.phase,
    settings: state.settings,
    board: state.board,
    buildings: state.buildings,
    roads: state.roads,
    blocker: state.blocker,
    seats: state.seats.map((current) => projectSeat(state, current)),
    ownHand: seatParts.ownHand,
    setup: state.setup,
    turn: state.turn,
    rush: state.rush,
    deckCounts: projectDeckCounts(state),
    bank: state.bank,
    awards: state.awards,
    trades: state.trades,
    pending: state.pending,
    sea: state.sea === null ? null : projectSea(state.sea),
    cities: state.cities === null ? null : projectCities(state, state.cities),
    deadlines: state.deadlines,
    diceHistory: state.diceHistory,
    winner: state.winner,
    connectedSeats,
    legalActions: seatParts.legalActions,
    harvestHints: seatParts.harvestHints,
  };
}
