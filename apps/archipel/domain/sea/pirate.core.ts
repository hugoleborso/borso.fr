import type { Refusal } from '../action.types';
import type { TileId } from '../board/board.types';
import { requireEdge, requireTile } from '../board/board-graph.core';
import { isSeaTile } from '../board/coast.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { requireSeat, requireTurn } from '../rules/game-access.core';
import { countCards } from '../rules/hand.core';
import { decidePlay, type Play } from '../rules/play.core';
import { requireSea, updateSea } from './sea-access.core';

function refusePirateSpot(state: GameState, seat: SeatIndex, tile: TileId): Refusal | null {
  if (state.phase !== 'awaiting-decisions') return 'wrong-phase';
  const decision = state.pending.find(
    (pending) => pending.kind === 'move-blocker' && pending.seat === seat,
  );
  if (decision?.kind !== 'move-blocker') return 'nothing-to-decide';
  if (!decision.blockers.includes('pirate')) return 'blocker-inactive';
  if (state.board.tiles[tile] === undefined) return 'spot-not-legal';
  if (tile === requireSea(state).pirate) return 'blocker-must-move';
  return isSeaTile(requireTile(state.board, tile)) ? null : 'spot-not-legal';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function listPirateVictims(state: GameState, mover: SeatIndex, tile: TileId): SeatIndex[] {
  const owners = requireSea(state)
    .ships.filter((ship) => requireEdge(state.board, ship.edge).tiles.includes(tile))
    .map((ship) => ship.seat);
  return [...new Set(owners)]
    .filter((seat) => seat !== mover && countCards(requireSeat(state, seat).hand) > 0)
    .toSorted((left, right) => left - right);
}

export function preparePirateMove(state: GameState, seat: SeatIndex, tile: TileId): Play {
  return decidePlay(refusePirateSpot(state, seat, tile), () => {
    const victims = listPirateVictims(state, seat, tile);
    const moved = updateSea(state, (sea) => ({ ...sea, pirate: tile }));
    return victims.length === 0
      ? { ...moved, phase: requireTurn(state).hasRolled ? 'main' : 'roll', pending: [] }
      : { ...moved, pending: [{ kind: 'steal', seat, victims }] };
  });
}
