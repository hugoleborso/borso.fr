import type { Action } from '../action.types';
import { COMMODITIES, RESOURCES } from '../board/board.types';
import type { GameState } from '../game-state.types';
import { type Defender, IMPROVEMENT_TRACKS, type ProgressCardPlay } from './cities.types';

function listProgressCardPlays(state: GameState): ProgressCardPlay[] {
  return [
    { kind: 'double-wheat' },
    { kind: 'double-ore' },
    { kind: 'free-roads' },
    { kind: 'activate-all-defenders' },
    ...state.buildings.map((building): ProgressCardPlay => ({
      kind: 'free-city-wall',
      vertex: building.vertex,
    })),
    ...RESOURCES.map((resource): ProgressCardPlay => ({ kind: 'resource-levy', resource })),
    ...COMMODITIES.map((commodity): ProgressCardPlay => ({ kind: 'commodity-levy', commodity })),
    ...state.board.tiles.map((tile): ProgressCardPlay => ({
      kind: 'blocker-sweep',
      tile: tile.id,
    })),
  ];
}

function listDefenderActions(state: GameState, defenders: readonly Defender[]): Action[] {
  return defenders.flatMap((defender): Action[] => [
    { type: 'activate-defender', vertex: defender.vertex },
    { type: 'promote-defender', vertex: defender.vertex },
    { type: 'chase-blocker', defender: defender.vertex },
    ...state.board.vertices.flatMap((vertex): Action[] => [
      { type: 'move-defender', from: defender.vertex, to: vertex.id },
      { type: 'displace-defender', from: defender.vertex, to: vertex.id },
    ]),
  ]);
}

// @FollowsBlueprint core-decision
export function listCitiesCandidates(state: GameState): Action[] {
  const { cities } = state;
  if (cities === null) return [];
  return [
    ...IMPROVEMENT_TRACKS.map((track): Action => ({ type: 'improve-city', track })),
    ...state.buildings.flatMap((building): Action[] => [
      { type: 'build-city-wall', vertex: building.vertex },
      { type: 'choose-pillaged-city', vertex: building.vertex },
    ]),
    ...state.board.vertices.flatMap((vertex): Action[] => [
      { type: 'build-defender', vertex: vertex.id },
      { type: 'relocate-defender', to: vertex.id },
    ]),
    { type: 'relocate-defender', to: null },
    ...listDefenderActions(state, cities.defenders),
    ...listProgressCardPlays(state).map((card): Action => ({ type: 'play-progress-card', card })),
    ...RESOURCES.map((resource): Action => ({ type: 'choose-aqueduct-resource', resource })),
  ];
}
