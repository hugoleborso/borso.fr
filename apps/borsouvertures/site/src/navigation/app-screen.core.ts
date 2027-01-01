import type { SyncStatus } from '@/review/sync.core';
import type { Skill } from '@/training/training-card.types';

export type AppTab = 'coach' | 'train' | 'games' | 'progress';

export type AppScreen =
  | { kind: 'coach' }
  | { kind: 'train' }
  | { kind: 'games' }
  | { kind: 'game'; gameId: string }
  | { kind: 'progress' }
  | { kind: 'training-session'; skill: Skill; gameId: string | null }
  | { kind: 'review-session'; deckId: string | null }
  | { kind: 'line-session'; deckId: string; lineName: string | null }
  | { kind: 'decks' }
  | { kind: 'deck'; deckId: string }
  | { kind: 'explore' }
  | { kind: 'credits' };

export type AppScreenKind = AppScreen['kind'];

export const APP_TABS: readonly AppTab[] = ['coach', 'train', 'games', 'progress'];
export const INITIAL_SCREEN: AppScreen = { kind: 'coach' };

const TAB_BY_SCREEN_KIND: Record<AppScreenKind, AppTab | null> = {
  coach: 'coach',
  train: 'train',
  games: 'games',
  game: 'games',
  progress: 'progress',
  'training-session': 'train',
  'review-session': 'train',
  'line-session': 'train',
  decks: 'train',
  deck: 'train',
  explore: 'train',
  credits: null,
};

const SCREEN_BY_TAB: Record<AppTab, AppScreen> = {
  coach: { kind: 'coach' },
  train: { kind: 'train' },
  games: { kind: 'games' },
  progress: { kind: 'progress' },
};

// @FollowsBlueprint core-view-intent
export function selectActiveTab(screen: AppScreen): AppTab | null {
  return TAB_BY_SCREEN_KIND[screen.kind];
}

export function selectTabScreen(tab: AppTab): AppScreen {
  return SCREEN_BY_TAB[tab];
}

export function selectSessionExitScreen(deckId: string | null): AppScreen {
  return deckId === null ? { kind: 'coach' } : { kind: 'deck', deckId };
}

export function selectTrainingExitScreen(gameId: string | null): AppScreen {
  return gameId === null ? { kind: 'train' } : { kind: 'game', gameId };
}

export function readScreenDeckId(screen: AppScreen): string | null {
  return 'deckId' in screen ? screen.deckId : null;
}

export function readScreenLineName(screen: AppScreen): string | null {
  return 'lineName' in screen ? screen.lineName : null;
}

export function readScreenSkill(screen: AppScreen): Skill | null {
  return 'skill' in screen ? screen.skill : null;
}

export function readScreenGameId(screen: AppScreen): string | null {
  return 'gameId' in screen ? screen.gameId : null;
}

export type AppScreenView = AppScreenKind | 'decks-load-failure';

const KINDS_THAT_READ_DECKS: ReadonlySet<AppScreenKind> = new Set([
  'coach',
  'progress',
  'review-session',
  'line-session',
  'decks',
  'deck',
]);

export function selectAppScreenView(
  screen: AppScreen,
  areDecksLoaded: boolean,
  deckIds: readonly string[],
): AppScreenView {
  if (!areDecksLoaded && KINDS_THAT_READ_DECKS.has(screen.kind)) return 'decks-load-failure';
  const deckId = readScreenDeckId(screen);
  if (deckId !== null && !deckIds.includes(deckId)) return 'decks';
  return screen.kind;
}

const KINDS_WITH_ROOM_FOR_A_BAND: ReadonlySet<AppScreenKind> = new Set([
  'coach',
  'train',
  'games',
  'progress',
  'decks',
  'credits',
]);

function hasRoomForABand(screen: AppScreen): boolean {
  return KINDS_WITH_ROOM_FOR_A_BAND.has(screen.kind);
}

export interface TrainerShellView {
  room: `${boolean}`;
  isSyncPausedShown: boolean;
}

export function describeTrainerShell(screen: AppScreen, syncStatus: SyncStatus): TrainerShellView {
  return {
    room: `${screen.kind !== 'training-session'}`,
    isSyncPausedShown: syncStatus === 'paused' && hasRoomForABand(screen),
  };
}

export function isSessionExpiryShown(
  screen: AppScreen,
  syncStatus: SyncStatus,
  session: { readonly signedIn: boolean } | undefined,
): boolean {
  return syncStatus === 'expired' && session?.signedIn === false && hasRoomForABand(screen);
}
