/** @DependsOnExternal browser-session-storage */

import { tabStorage } from '@borso/shared/persistence/browser/browser-storage';
import { type DockTargetBox, shouldPlayOpening, type ViewportSize } from './opening.core';

const PLAYED_KEY = 'talos.opening-played';
const PLAYED_VALUE = '1';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const DOCK_TARGET_SELECTOR = '[data-opening-dock]';
const HIDDEN = 'hidden';

export function hasOpeningPlayed(): boolean {
  return tabStorage.getItem(PLAYED_KEY) === PLAYED_VALUE;
}

export function didRecordOpening(): boolean {
  return tabStorage.setItem(PLAYED_KEY, PLAYED_VALUE);
}

export function shouldOpenThisLoad(isMotionReducedNow: boolean): boolean {
  const hasPlayed = hasOpeningPlayed();
  didRecordOpening();
  return shouldPlayOpening(hasPlayed, isMotionReducedNow);
}

export function isMotionReduced(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function readViewport(): ViewportSize {
  return { width: window.innerWidth, height: window.innerHeight };
}

function findDockTarget(): HTMLElement | null {
  return document.querySelector<HTMLElement>(DOCK_TARGET_SELECTOR);
}

export function measureDockTarget(): DockTargetBox | null {
  const target = findDockTarget();
  if (target === null) return null;
  const { left, top, width, height } = target.getBoundingClientRect();
  return { left, top, width, height };
}

export function setDockTargetHidden(isHidden: boolean): void {
  const target = findDockTarget();
  if (target === null) return;
  target.style.visibility = isHidden ? HIDDEN : '';
}
