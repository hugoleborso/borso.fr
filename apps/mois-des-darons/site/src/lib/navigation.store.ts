/** @DependsOnExternal browser-history */

import { useSyncExternalStore } from 'react';
import {
  composePlaceAddress,
  findScreenBelow,
  isOpenedMissing,
  type ListScreen,
  openScreen,
  parsePlace,
  type Place,
} from './navigation.core';

const POP_STATE_EVENT = 'popstate';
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
  window.history.pushState({ above: currentPlace.screen }, '', composePlaceAddress(place));
  refreshPlace();
}

export function closeInPlace(place: Place): void {
  const isOpenedInPlace = findScreenBelow(window.history.state) !== null;
  if (isOpenedInPlace) window.history.back();
  else replaceWith(place);
}

export function closeMissing(list: ListScreen, knownIds: readonly string[]): void {
  if (!isOpenedMissing(currentPlace, list, knownIds)) return;
  const isAboveItsList = findScreenBelow(window.history.state) === list;
  if (!isAboveItsList) {
    replaceWith({ ...openScreen(list), view: currentPlace.view });
    return;
  }
  const closeWhatIsBelow = () => {
    closeMissing(list, knownIds);
  };
  window.addEventListener(POP_STATE_EVENT, closeWhatIsBelow, { once: true });
  window.history.back();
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
