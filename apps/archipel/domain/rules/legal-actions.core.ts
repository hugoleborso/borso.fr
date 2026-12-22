import type { Action, DevelopmentCardPlay } from '../action.types';
import { RESOURCES } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { listCitiesCandidates } from '../cities/cities-candidates.core';
import { prepareAction } from '../reduce.core';
import { listSeaCandidates } from '../sea/sea-handlers.core';
import { HAND_CARDS } from './hand.core';
import { computeTradeRates } from './trade-rate.core';

function listYearOfPlentyPairs(): DevelopmentCardPlay[] {
  return RESOURCES.flatMap((first, index) =>
    RESOURCES.slice(index).map((second): DevelopmentCardPlay => ({
      kind: 'year-of-plenty',
      resources: [first, second],
    })),
  );
}

function listDevelopmentCardPlays(): DevelopmentCardPlay[] {
  return [
    { kind: 'knight' },
    { kind: 'road-building' },
    ...listYearOfPlentyPairs(),
    ...RESOURCES.map((resource): DevelopmentCardPlay => ({ kind: 'monopoly', resource })),
  ];
}

function listBankTrades(state: GameState, seat: SeatIndex): Action[] {
  const rates = computeTradeRates(state, seat);
  // Stryker disable next-line ConditionalExpression: equivalent mutant, refuseBankTrade refuses every commodity without the city expansion, so listing them changes the cost and never the result.
  const cards = state.cities === null ? RESOURCES : HAND_CARDS;
  return cards.flatMap((give) =>
    cards.map((receive): Action => ({
      type: 'trade-with-bank',
      give: { [give]: rates[give] },
      receive: { [receive]: 1 },
    })),
  );
}

function listTradeAnswers(state: GameState): Action[] {
  return state.trades.flatMap((offer): Action[] => [
    { type: 'answer-trade', offer: offer.id, answer: { kind: 'accept' } },
    { type: 'answer-trade', offer: offer.id, answer: { kind: 'refuse' } },
    { type: 'withdraw-trade', offer: offer.id },
    ...offer.answers.map((entry): Action => ({
      type: 'confirm-trade',
      offer: offer.id,
      partner: entry.seat,
    })),
  ]);
}

function listCandidates(state: GameState, seat: SeatIndex): Action[] {
  return [
    { type: 'roll' },
    { type: 'end-turn' },
    { type: 'pass-build-window' },
    { type: 'buy-development-card' },
    { type: 'vote-done' },
    ...state.board.vertices.map((vertex): Action => ({
      type: 'place-settlement',
      vertex: vertex.id,
    })),
    ...state.board.edges.map((edge): Action => ({ type: 'place-road', edge: edge.id })),
    ...state.buildings.map((building): Action => ({ type: 'place-city', vertex: building.vertex })),
    ...listDevelopmentCardPlays().map((card): Action => ({ type: 'play-development-card', card })),
    ...state.board.tiles.map((tile): Action => ({
      type: 'move-blocker',
      blocker: 'blocker',
      tile: tile.id,
    })),
    ...state.seats.map((victim): Action => ({ type: 'steal', victim: victim.seat })),
    ...listBankTrades(state, seat),
    ...listTradeAnswers(state),
    ...listCitiesCandidates(state),
    ...listSeaCandidates(state, seat),
  ];
}

// @FollowsBlueprint core-decision
export function listLegalActions(state: GameState, seat: SeatIndex): Action[] {
  return listCandidates(state, seat).filter(
    (action) => prepareAction(state, seat, action).refusal === null,
  );
}
