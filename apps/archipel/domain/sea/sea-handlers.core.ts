import type { Action } from '../action.types';
import { RESOURCES, type Resource } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { acceptPlay, type Play, refusePlay } from '../rules/play.core';
import { countGoldToChoose, prepareChooseGold } from './gold.core';
import { listTilesToReveal, revealTiles } from './hidden-tile.core';
import { awardIslandBonus } from './island.core';
import { isSeaEdge, requireSea } from './sea-access.core';
import type { SeaAction } from './sea.types';
import { isShipOpen, prepareMoveShip, prepareShip } from './ship.core';

type ResourceChoice = Readonly<Partial<Record<Resource, number>>>;

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareSeaAction(state: GameState, seat: SeatIndex, action: SeaAction): Play {
  if (state.sea === null) return refusePlay('wrong-phase');
  switch (action.type) {
    case 'place-ship':
      return prepareShip(state, seat, action.edge);
    case 'move-ship':
      return prepareMoveShip(state, seat, action.from, action.to);
    case 'choose-gold':
      return prepareChooseGold(state, seat, action.resources);
  }
}

export function followSeaPlacement(
  state: GameState,
  seat: SeatIndex,
  action: Action,
  play: Play,
): Play {
  if (play.refusal !== null || state.sea === null) return play;
  return acceptPlay((context) => {
    const tiles = listTilesToReveal(state, action);
    const placed = play.apply(context);
    const rewarded =
      action.type === 'place-settlement' && state.phase !== 'setup'
        ? awardIslandBonus(state, placed, seat, action.vertex)
        : placed;
    return revealTiles(rewarded, seat, tiles, context);
  });
}

function listResourceChoices(size: number, offset: number): ResourceChoice[] {
  const resource = RESOURCES[offset];
  if (resource === undefined) return size === 0 ? [{}] : [];
  return Array.from({ length: size + 1 }, (_, taken) => taken).flatMap((taken) =>
    listResourceChoices(size - taken, offset + 1).map((rest) =>
      taken === 0 ? rest : { ...rest, [resource]: taken },
    ),
  );
}

function listGoldChoices(state: GameState, seat: SeatIndex): Action[] {
  const decision = state.pending.find(
    (pending) => pending.kind === 'choose-gold' && pending.seat === seat,
  );
  if (decision?.kind !== 'choose-gold') return [];
  return listResourceChoices(countGoldToChoose(state, decision), 0).map((resources): Action => ({
    type: 'choose-gold',
    resources,
  }));
}

export function listSeaCandidates(state: GameState, seat: SeatIndex): Action[] {
  if (state.sea === null) return [];
  const seaEdges = state.board.edges
    .filter((edge) => isSeaEdge(state.board, edge.id))
    .map((edge) => edge.id);
  return [
    ...seaEdges.map((edge): Action => ({ type: 'place-ship', edge })),
    ...requireSea(state)
      .ships.filter((ship) => ship.seat === seat && isShipOpen(state, ship))
      .flatMap((ship) =>
        seaEdges.map((edge): Action => ({ type: 'move-ship', from: ship.edge, to: edge })),
      ),
    ...state.board.tiles.map((tile): Action => ({
      type: 'move-blocker',
      blocker: 'pirate',
      tile: tile.id,
    })),
    ...listGoldChoices(state, seat),
  ];
}
