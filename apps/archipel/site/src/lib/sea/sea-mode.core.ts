import type { SeaMode } from '@domain/table-entry.core';
import type { SeaScene } from './sea-scene.store';

export interface SeaMeans {
  readonly canDraw: boolean;
  readonly wantsLessMotion: boolean;
}

export interface FrameMoment {
  readonly mode: SeaMode;
  readonly isPageHidden: boolean;
  readonly isStale: boolean;
  readonly sinceLastFrame: number;
}

const WAVE_MILLISECONDS = 10_000;
const LEAST_MILLISECONDS_PER_FRAME = 32;

// @FollowsBlueprint core-decision
export function decideSeaMode({ canDraw, wantsLessMotion }: SeaMeans): SeaMode {
  if (!canDraw) return 'gradient';
  return wantsLessMotion ? 'still' : 'live';
}

export function isSeaAnimated({
  mode,
  isPageHidden,
}: Pick<FrameMoment, 'mode' | 'isPageHidden'>): boolean {
  return mode === 'live' && !isPageHidden;
}

export function isFrameDue({ mode, isPageHidden, isStale, sinceLastFrame }: FrameMoment): boolean {
  if (mode === 'gradient' || isPageHidden) return false;
  if (isStale) return true;
  return mode === 'live' && sinceLastFrame >= LEAST_MILLISECONDS_PER_FRAME;
}

export function isLandNew(land: SeaScene['land'], bakedLand: SeaScene['land'] | null): boolean {
  return land !== bakedLand;
}

export function pickWaveMoment(mode: SeaMode, now: number): number {
  return mode === 'live' ? (now % WAVE_MILLISECONDS) / WAVE_MILLISECONDS : 0;
}
