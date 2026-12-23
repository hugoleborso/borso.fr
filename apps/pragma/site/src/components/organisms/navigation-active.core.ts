/** @Feature shell */

import type { ParseKeys } from 'i18next';
import { SONG_VIEW_TAB_PARAM, type SongPageTab } from '../../routes/catalog/song-view-tab.core';
import type { IconName } from '../atoms/Icon';

export type ShellTabId = 'home' | 'sessions' | 'setlists' | 'songs' | 'band';

export interface ShellTab {
  readonly id: ShellTabId;
  readonly to: string;
  readonly labelKey: ParseKeys;
  readonly icon: IconName;
}

export const SHELL_TABS: readonly ShellTab[] = [
  { id: 'home', to: '/app', labelKey: 'nav.home', icon: 'home' },
  { id: 'sessions', to: '/sessions', labelKey: 'nav.sessions', icon: 'sessions' },
  { id: 'setlists', to: '/setlists', labelKey: 'nav.setlists', icon: 'setlist' },
  { id: 'songs', to: '/catalog', labelKey: 'nav.songs', icon: 'song' },
  { id: 'band', to: '/band', labelKey: 'nav.band', icon: 'members' },
];

export const RETURN_PATH_PARAM = 'back';

const SONG_LINKS_TAB: SongPageTab = 'links';
const HOME_PATH = '/app';
const PATH_SEPARATOR = '/';

const DESTINATIONS_BY_TAB: readonly (readonly [ShellTabId, readonly string[]])[] = [
  ['sessions', ['/sessions']],
  ['setlists', ['/setlists']],
  ['songs', ['/catalog']],
  [
    'band',
    [
      '/band',
      '/tasks',
      '/members',
      '/instruments',
      '/bars',
      '/compos',
      '/inspirations',
      '/improvements',
      '/account',
    ],
  ],
];

const SONG_PAGE_PATTERN = /^\/catalog\/[^/]+\/?$/;

export interface ShellLocation {
  readonly pathname: string;
  readonly search: string;
}

// @FollowsBlueprint core-decision
export function isInstallOfferGivingWay({ pathname, search }: ShellLocation): boolean {
  const isLinksTab = new URLSearchParams(search).get(SONG_VIEW_TAB_PARAM) === SONG_LINKS_TAB;
  return isLinksTab && SONG_PAGE_PATTERN.test(pathname);
}

function isAtOrBelow(pathname: string, destination: string): boolean {
  return pathname === destination || pathname.startsWith(`${destination}${PATH_SEPARATOR}`);
}

// @FollowsBlueprint core-decision
export function selectActiveTab(
  pathname: string,
  returnPath: string | null = null,
): ShellTabId | null {
  if (returnPath !== null) return selectActiveTab(returnPath);
  if (pathname === HOME_PATH) return 'home';
  const holder = DESTINATIONS_BY_TAB.find(([, destinations]) =>
    destinations.some((destination) => isAtOrBelow(pathname, destination)),
  );
  return holder?.[0] ?? null;
}
