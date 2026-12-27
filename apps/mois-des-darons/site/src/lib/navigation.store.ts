/** @DependsOnExternal browser-history */

import { useSyncExternalStore } from 'react';
import {
  composePlaceAddress,
  isOpenedInPlace,
  isOpenedMissing,
  type ListScreen,
  openScreen,
  parsePlace,
  type Place,
} from './navigation.core';

const POP_STATE_EVENT = 'popstate';
const OPENED_IN_PLACE = { isOpenedInPlace: true } as const;
const listeners = new Set<() => void>();

let currentPlace = parsePlace(window.location.search);

function refreshPlace(): void {
  currentPlace = parsePlace(window.location.search);
  listeners.forEach((listener) => listener());
}

function subscribeToPlace(onStoreChange: () => void): () => void {
  const isFirstListener = listeners.size === 0;
  listeners.add(onStoreChange);
  if (isFirstListener) window.addEventListener(POP_STATE_EVENT, refreshPlace);
  return () => {
    listeners.delete(onStoreChange);
    if (listeners.size === 0) window.removeEventListener(POP_STATE_EVENT, refreshPlace);
  };
}

function readPlace(): Place {
  return currentPlace;
}

export function navigateTo(place: Place): void {
  const address = composePlaceAddress(place);
  const isAlreadyThere = address === `/${window.location.search}`;
  if (!isAlreadyThere) window.history.pushState(null, '', address);
  window.scrollTo(0, 0);
  refreshPlace();
}

export function replaceWith(place: Place): void {
  window.history.replaceState(window.history.state, '', composePlaceAddress(place));
  refreshPlace();
}

export function openInPlace(place: Place): void {
  window.history.pushState(OPENED_IN_PLACE, '', composePlaceAddress(place));
  refreshPlace();
}

export function closeInPlace(place: Place): void {
  const isAboveItsList = isOpenedInPlace(window.history.state);
  if (isAboveItsList) window.history.back();
  else replaceWith(place);
}

export function closeMissing(list: ListScreen, knownIds: readonly string[]): void {
  if (!isOpenedMissing(currentPlace, list, knownIds)) return;
  const closeWhatIsBelow = () => {
    closeMissing(list, knownIds);
  };
  const isAboveItsList = isOpenedInPlace(window.history.state);
  if (isAboveItsList) window.addEventListener(POP_STATE_EVENT, closeWhatIsBelow, { once: true });
  closeInPlace({ ...openScreen(list), view: currentPlace.view });
}

// @FollowsBlueprint hook-external-store
export function usePlace(): Place {
  return useSyncExternalStore(subscribeToPlace, readPlace, readPlace);
}

function readSearch(): string {
  return window.location.search;
}

export function useAddressQuery(): string {
  return useSyncExternalStore(subscribeToPlace, readSearch, readSearch);
}
