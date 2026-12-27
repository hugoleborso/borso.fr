import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import type { TableSeat } from '@domain/views/live-message.types';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView, Viewer } from '@domain/views/seat-view.types';
import {
  makeFixtureSettings,
  startFixtureGame,
} from '@site/components/organisms/board-fixtures.core';
import type { GameCache } from './game-cache.core';

export const FIXTURE_CODE = 'KX7PQ';

export const FIXTURE_TABLE: readonly TableSeat[] = [
  { seat: 0, kind: 'human', nickname: 'Camille', colour: 'red', bot: null, isReady: false },
  { seat: 1, kind: 'human', nickname: 'Hugo', colour: 'blue', bot: null, isReady: true },
  {
    seat: 2,
    kind: 'bot',
    nickname: '',
    colour: 'orange',
    bot: { level: 'casual', style: 'merchant' },
    isReady: false,
  },
  { seat: 3, kind: 'human', nickname: 'Inès', colour: 'white', bot: null, isReady: false },
];

const STARTED_STATE: GameState = startFixtureGame(
  createInitialState({ ...makeFixtureSettings('base'), pointTarget: 10 }),
);

// @FollowsBlueprint test-fixtures-object-mother
export function makeFixtureView(
  change: Partial<SeatView> = {},
  viewer: Viewer = { kind: 'seat', seat: 0 },
): SeatView {
  return { ...buildSeatView(STARTED_STATE, viewer), ...change };
}

export function makeFixtureCache(change: Partial<GameCache> = {}, seat: SeatIndex = 0): GameCache {
  return {
    code: FIXTURE_CODE,
    status: 'live',
    hostSeat: 0,
    rematchCode: null,
    groupId: null,
    table: FIXTURE_TABLE,
    view: makeFixtureView({}, { kind: 'seat', seat }),
    log: [],
    connectedSeats: [0, 1],
    absences: [],
    spectatorCount: 0,
    harvest: null,
    absence: null,
    reactions: [],
    ...change,
  };
}
