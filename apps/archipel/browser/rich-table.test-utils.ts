import type { GameState } from '@domain/game-state.types';
import type { SeatCount, SeatIndex } from '@domain/game-settings.types';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import { dealTo, HAND } from './browser-table.test-utils';

const CITIES_WORTH_TWO_DIGITS = 5;

// @FollowsBlueprint test-fixtures-object-mother
export function startCities(seatCount: SeatCount): GameState {
  const midgame = driveFixtureGame({ ...makeFixtureSettings('cities'), seatCount }, 'midgame');
  return dealTo({ ...midgame, phase: 'main', pending: [] }, HAND);
}

export function enrich(
  state: GameState,
  turn: SeatIndex,
  cityCount = CITIES_WORTH_TWO_DIGITS,
): GameState {
  const vertices = state.board.vertices.slice(0, state.seats.length * cityCount);
  return {
    ...state,
    turn: { seat: turn, number: 40, hasRolled: true, buildWindow: null },
    buildings: vertices.map(({ id }, index) => ({
      vertex: id,
      seat: index % state.seats.length,
      kind: 'city' as const,
    })),
  };
}
