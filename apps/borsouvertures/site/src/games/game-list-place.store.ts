import type { TimeClassFilter } from './game-list.core';

interface GameListPlace {
  timeClass: TimeClassFilter;
  scrollTop: number;
}

const store: { place: GameListPlace } = { place: { timeClass: 'all', scrollTop: 0 } };

// @FollowsBlueprint browser-edge-module
export function leaveGameList(): void {
  store.place = { ...store.place, scrollTop: window.scrollY };
}

export function keepGameListFilter(timeClass: TimeClassFilter): void {
  store.place = { ...store.place, timeClass };
}

export function readGameListFilter(): TimeClassFilter {
  return store.place.timeClass;
}

export function returnToGameListPlace(): void {
  const { scrollTop } = store.place;
  const isAtTheTop = scrollTop === 0;
  if (isAtTheTop) return;
  store.place = { ...store.place, scrollTop: 0 };
  window.scrollTo(0, scrollTop);
}

export function showPageFromTheTop(): void {
  const isScrolled = window.scrollY > 0;
  if (isScrolled) window.scrollTo(0, 0);
}
