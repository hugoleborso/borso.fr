import type { Point } from '@site/lib/board/board-geometry.core';
import type { SeaMode } from '@domain/table-entry.core';

export interface SeaView {
  readonly left: number;
  readonly top: number;
  readonly pixelsPerUnit: number;
  readonly openedPixelsPerUnit: number;
}

export interface SeaScene {
  readonly land: readonly Point[];
  readonly widerSand: number;
  readonly locate: () => SeaView;
}

const NO_LAND: readonly Point[] = [];
const PIXELS_PER_UNIT_WITHOUT_LAND = 70;
const OPEN_SEA_VIEW: SeaView = {
  left: 0,
  top: 0,
  pixelsPerUnit: PIXELS_PER_UNIT_WITHOUT_LAND,
  openedPixelsPerUnit: PIXELS_PER_UNIT_WITHOUT_LAND,
};
export const OPEN_SEA: SeaScene = {
  land: NO_LAND,
  widerSand: 0,
  locate: () => OPEN_SEA_VIEW,
};

const listeners = new Set<() => void>();
let shownScene = OPEN_SEA;
let shownMode: SeaMode = 'gradient';

// @FollowsBlueprint external-store-module
export function subscribeToSeaScene(onSceneChange: () => void): () => void {
  listeners.add(onSceneChange);
  return () => {
    listeners.delete(onSceneChange);
  };
}

export function publishSeaScene(scene: SeaScene): void {
  shownScene = scene;
  listeners.forEach((listener) => listener());
}

export function readSeaScene(): SeaScene {
  return shownScene;
}

export function announceSeaMode(mode: SeaMode): void {
  shownMode = mode;
}

export function readSeaMode(): SeaMode {
  return shownMode;
}
