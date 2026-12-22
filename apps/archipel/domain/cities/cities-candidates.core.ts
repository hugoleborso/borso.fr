import type { Action } from '../action.types';
import { COMMODITIES, type HandCardCounts, RESOURCES, type TileId } from '../board/board.types';
import { readNumberToken } from '../board/coast.core';
import type { GameState } from '../game-state.types';
import { EVERY_DICE_PAIR } from '../rules/dice.core';
import { requireSeat } from '../rules/game-access.core';
import { changeCount, HAND_CARDS, readCount } from '../rules/hand.core';
import {
  type Defender,
  IMPROVEMENT_TRACKS,
  PROGRESS_CARDS,
  type ProgressCardKind,
  type ProgressCardPlay,
} from './cities.types';

const PROGRESS_KINDS: readonly ProgressCardKind[] = IMPROVEMENT_TRACKS.flatMap(
  (track) => PROGRESS_CARDS[track],
);

function listTokenTiles(state: GameState): TileId[] {
  return state.board.tiles
    .filter((tile) => readNumberToken(tile.face) !== null)
    .map((tile) => tile.id);
}

function listTokenSwaps(state: GameState): ProgressCardPlay[] {
  const tiles = listTokenTiles(state);
  return tiles.flatMap((first) =>
    tiles.map((second): ProgressCardPlay => ({
      kind: 'swap-number-tokens',
      tiles: [first, second],
    })),
  );
}

function listPromotionPicks(defenders: readonly Defender[]): ProgressCardPlay[] {
  return defenders.flatMap((first) => [
    { kind: 'free-promotions', defenders: [first.vertex] },
    ...defenders.map((second): ProgressCardPlay => ({
      kind: 'free-promotions',
      defenders: [first.vertex, second.vertex],
    })),
  ]);
}

function listScienceAndTradePlays(
  state: GameState,
  defenders: readonly Defender[],
): ProgressCardPlay[] {
  return [
    { kind: 'double-wheat' },
    { kind: 'double-ore' },
    { kind: 'free-roads' },
    { kind: 'forced-exchange' },
    ...EVERY_DICE_PAIR.map((dice): ProgressCardPlay => ({ kind: 'choose-dice', dice })),
    ...listTokenSwaps(state),
    ...IMPROVEMENT_TRACKS.map((track): ProgressCardPlay => ({
      kind: 'cheaper-improvement',
      track,
    })),
    ...state.buildings.flatMap((building): ProgressCardPlay[] => [
      { kind: 'free-city-wall', vertex: building.vertex },
      { kind: 'cheaper-city', vertex: building.vertex },
    ]),
    ...listPromotionPicks(defenders),
    ...RESOURCES.map((resource): ProgressCardPlay => ({ kind: 'resource-levy', resource })),
    ...COMMODITIES.map((commodity): ProgressCardPlay => ({ kind: 'commodity-levy', commodity })),
    ...HAND_CARDS.map((card): ProgressCardPlay => ({ kind: 'cheap-trades', card })),
  ];
}

function listPoliticsPlays(state: GameState, defenders: readonly Defender[]): ProgressCardPlay[] {
  return [
    { kind: 'activate-all-defenders' },
    { kind: 'sabotage' },
    { kind: 'collect-gifts' },
    ...state.seats.flatMap((victim): ProgressCardPlay[] => [
      { kind: 'take-from-leader', victim: victim.seat },
      { kind: 'desert-defender', victim: victim.seat },
      { kind: 'spy', victim: victim.seat },
    ]),
    ...state.board.tiles.flatMap((tile): ProgressCardPlay[] => [
      { kind: 'blocker-sweep', tile: tile.id },
      { kind: 'place-merchant', tile: tile.id },
    ]),
    ...state.roads.map((road): ProgressCardPlay => ({ kind: 'remove-road', edge: road.edge })),
    ...defenders.map((defender): ProgressCardPlay => ({
      kind: 'displace-defender',
      defender: defender.vertex,
    })),
  ];
}

function listDefenderActions(state: GameState, defenders: readonly Defender[]): Action[] {
  return defenders.flatMap((defender): Action[] => [
    { type: 'activate-defender', vertex: defender.vertex },
    { type: 'promote-defender', vertex: defender.vertex },
    { type: 'chase-blocker', defender: defender.vertex },
    { type: 'remove-defender', vertex: defender.vertex },
    ...state.board.vertices.flatMap((vertex): Action[] => [
      { type: 'move-defender', from: defender.vertex, to: vertex.id },
      { type: 'displace-defender', from: defender.vertex, to: vertex.id },
    ]),
  ]);
}

export function listHandPicks(hand: HandCardCounts, count: number, start = 0): HandCardCounts[] {
  if (count === 0) return [{}];
  return HAND_CARDS.map((card, index) => ({ card, index }))
    .filter(({ card, index }) => index >= start && readCount(hand, card) > 0)
    .flatMap(({ card, index }) =>
      listHandPicks(changeCount(hand, card, -1), count - 1, index).map((pick) =>
        changeCount(pick, card, 1),
      ),
    );
}

function listCardAnswers(state: GameState): Action[] {
  const gifts = state.pending
    .filter((decision) => decision.kind === 'give-cards')
    .flatMap((decision) =>
      listHandPicks(requireSeat(state, decision.seat).hand, decision.count).map(
        (cards): Action => ({ type: 'give-cards', cards }),
      ),
    );
  const takes = state.pending
    .filter((decision) => decision.kind === 'take-cards')
    .flatMap((decision) =>
      listHandPicks(requireSeat(state, decision.from).hand, decision.count).map(
        (cards): Action => ({ type: 'take-cards', cards }),
      ),
    );
  return [...gifts, ...takes];
}

function listDecisionAnswers(state: GameState): Action[] {
  return [
    ...RESOURCES.map((resource): Action => ({ type: 'choose-aqueduct-resource', resource })),
    ...IMPROVEMENT_TRACKS.map((track): Action => ({ type: 'choose-progress-reward', track })),
    ...COMMODITIES.map((commodity): Action => ({ type: 'give-commodity', commodity })),
    ...PROGRESS_KINDS.flatMap((card): Action[] => [
      { type: 'discard-progress-card', card },
      { type: 'take-progress-card', card },
    ]),
    ...listCardAnswers(state),
  ];
}

// @FollowsBlueprint core-decision
export function listCitiesCandidates(state: GameState): Action[] {
  const { cities } = state;
  if (cities === null) return [];
  const plays = [
    ...listScienceAndTradePlays(state, cities.defenders),
    ...listPoliticsPlays(state, cities.defenders),
  ];
  return [
    ...IMPROVEMENT_TRACKS.map((track): Action => ({ type: 'improve-city', track })),
    ...state.buildings.flatMap((building): Action[] => [
      { type: 'build-city-wall', vertex: building.vertex },
      { type: 'choose-pillaged-city', vertex: building.vertex },
    ]),
    ...state.board.vertices.flatMap((vertex): Action[] => [
      { type: 'build-defender', vertex: vertex.id },
      { type: 'relocate-defender', to: vertex.id },
      { type: 'place-deserted-defender', vertex: vertex.id },
    ]),
    { type: 'relocate-defender', to: null },
    ...listDefenderActions(state, cities.defenders),
    ...plays.map((card): Action => ({ type: 'play-progress-card', card })),
    ...listDecisionAnswers(state),
  ];
}
