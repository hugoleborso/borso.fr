import { JOIN_CODE_LENGTH } from '@domain/join-code.core';

export type Screen =
  | { readonly name: 'home' }
  | { readonly name: 'create-rules' }
  | { readonly name: 'create-seats' }
  | { readonly name: 'game'; readonly code: string }
  | { readonly name: 'account'; readonly search: string }
  | { readonly name: 'settings' }
  | { readonly name: 'history' }
  | { readonly name: 'game-summary'; readonly code: string }
  | { readonly name: 'statistics'; readonly code: string }
  | { readonly name: 'replay'; readonly code: string }
  | { readonly name: 'groups' }
  | { readonly name: 'group'; readonly groupId: string }
  | { readonly name: 'not-found'; readonly path: string };

export type NavigationTab = 'home' | 'groups' | 'history' | 'settings';

export type TransitionDirection = 'forward' | 'backward' | 'none';

export interface NavigationSnapshot {
  readonly screen: Screen;
  readonly depth: number;
  readonly direction: TransitionDirection;
}

export interface HistoryEntry {
  readonly depth: number;
}

export const FIXED_SCREENS: Readonly<Record<string, Screen>> = {
  '/': { name: 'home' },
  '/new': { name: 'create-rules' },
  '/new/seats': { name: 'create-seats' },
  '/settings': { name: 'settings' },
  '/history': { name: 'history' },
  '/groups': { name: 'groups' },
};

const CODE = `([A-Za-z2-9]{${JOIN_CODE_LENGTH}})`;
const JOIN_CODE_PATH = new RegExp(`^/${CODE}$`, 'u');
const HISTORY_PREFIX = '/history/';
const FINISHED_GAME_PATH = new RegExp(`^${HISTORY_PREFIX}${CODE}(?:/stats|/replay)?$`, 'u');
const GROUP_PATH = /^\/groups\/([^/]+)$/u;
const ACCOUNT_PATH = '/account';
const TRAILING_SLASH = /(.)\/$/u;

function parseFinishedGame(pathname: string): Screen | null {
  if (!FINISHED_GAME_PATH.test(pathname)) return null;
  const codeStart = HISTORY_PREFIX.length;
  const code = pathname.slice(codeStart, codeStart + JOIN_CODE_LENGTH).toUpperCase();
  if (pathname.endsWith('/stats')) return { name: 'statistics', code };
  if (pathname.endsWith('/replay')) return { name: 'replay', code };
  return { name: 'game-summary', code };
}

// @FollowsBlueprint route-table
export function parseScreen(rawPathname: string, search = ''): Screen {
  const pathname = rawPathname.replace(TRAILING_SLASH, '$1');
  const fixed = FIXED_SCREENS[pathname];
  if (fixed !== undefined) return fixed;
  if (pathname === ACCOUNT_PATH) return { name: 'account', search };
  const code = JOIN_CODE_PATH.exec(pathname)?.[1];
  if (code !== undefined) return { name: 'game', code: code.toUpperCase() };
  const groupId = GROUP_PATH.exec(pathname)?.[1];
  if (groupId !== undefined) return { name: 'group', groupId };
  return parseFinishedGame(pathname) ?? { name: 'not-found', path: pathname };
}

export function composeScreenPath(screen: Screen): string {
  switch (screen.name) {
    case 'home':
      return '/';
    case 'not-found':
      return screen.path;
    case 'create-rules':
      return '/new';
    case 'create-seats':
      return '/new/seats';
    case 'game':
      return `/${screen.code}`;
    case 'account':
      return `${ACCOUNT_PATH}${screen.search}`;
    case 'settings':
      return '/settings';
    case 'history':
      return '/history';
    case 'game-summary':
      return `/history/${screen.code}`;
    case 'statistics':
      return `/history/${screen.code}/stats`;
    case 'replay':
      return `/history/${screen.code}/replay`;
    case 'groups':
      return '/groups';
    case 'group':
      return `/groups/${screen.groupId}`;
  }
}

const TAB_OF_SCREEN: Readonly<Partial<Record<Screen['name'], NavigationTab>>> = {
  home: 'home',
  groups: 'groups',
  history: 'history',
  settings: 'settings',
};

export interface NavigationTabEntry {
  readonly tab: NavigationTab;
  readonly concept: 'ui.home' | 'ui.groups' | 'ui.history' | 'ui.settings';
  readonly labelKey: 'nav.home' | 'nav.groups' | 'nav.history' | 'nav.settings';
  readonly screen: Screen;
}

export const NAVIGATION_TABS: readonly NavigationTabEntry[] = [
  { tab: 'home', concept: 'ui.home', labelKey: 'nav.home', screen: { name: 'home' } },
  { tab: 'groups', concept: 'ui.groups', labelKey: 'nav.groups', screen: { name: 'groups' } },
  { tab: 'history', concept: 'ui.history', labelKey: 'nav.history', screen: { name: 'history' } },
  {
    tab: 'settings',
    concept: 'ui.settings',
    labelKey: 'nav.settings',
    screen: { name: 'settings' },
  },
];

export function selectNavigationTab(screen: Screen): NavigationTab | null {
  return TAB_OF_SCREEN[screen.name] ?? null;
}

export function readHistoryDepth(state: unknown): number {
  if (typeof state !== 'object' || state === null || !('depth' in state)) return 0;
  const { depth } = state;
  return Number.isInteger(depth) ? Math.max(0, Number(depth)) : 0;
}

export function selectDirection(previousDepth: number, nextDepth: number): TransitionDirection {
  if (nextDepth > previousDepth) return 'forward';
  if (nextDepth < previousDepth) return 'backward';
  return 'none';
}

export function readNavigationSnapshot(
  location: { readonly pathname: string; readonly search: string },
  historyState: unknown,
  previousDepth: number,
): NavigationSnapshot {
  const depth = readHistoryDepth(historyState);
  return {
    screen: parseScreen(location.pathname, location.search),
    depth,
    direction: selectDirection(previousDepth, depth),
  };
}

export function canGoBackInHistory(depth: number): boolean {
  return depth > 0;
}
