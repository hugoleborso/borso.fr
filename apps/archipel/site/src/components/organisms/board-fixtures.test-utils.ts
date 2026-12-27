import type { GameSettings } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import * as fixtures from './board-fixtures.core';

const driven = new Map<string, GameState>();
const viewed = new Map<string, SeatView>();

function recall<TValue>(known: Map<string, TValue>, key: string, play: () => TValue): TValue {
  const value = known.get(key) ?? play();
  known.set(key, value);
  return value;
}

// @FollowsBlueprint test-fixtures-object-mother
export function driveFixtureGame(
  settings: GameSettings,
  stage: fixtures.BoardFixtureStage,
): GameState {
  return recall(driven, JSON.stringify([settings, stage]), () =>
    fixtures.driveFixtureGame(settings, stage),
  );
}

export function buildFixtureView(
  name: fixtures.BoardFixtureName,
  stage: fixtures.BoardFixtureStage,
): SeatView {
  return recall(viewed, `${name} ${stage}`, () => fixtures.buildFixtureView(name, stage));
}
