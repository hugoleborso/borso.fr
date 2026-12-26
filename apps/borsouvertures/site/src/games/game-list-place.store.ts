import type { TimeClassFilter } from './game-list.core';

interface GameListPlace {
  timeClass: TimeClassFilter;
  scrollTop: number;
}

const APP_SCROLL = '[data-app-scroll]';

const store: { place: GameListPlace } = { place: { timeClass: 'all', scrollTop: 0 } };

// @FollowsBlueprint browser-edge-module
export function leaveGameList(): void {
  store.place = { ...store.place, scrollTop: document.querySelector(APP_SCROLL)?.scrollTop ?? 0 };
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
  const appScroll = document.querySelector(APP_SCROLL);
  if (appScroll !== null) appScroll.scrollTop = scrollTop;
}
