import { describe, expect, it } from 'vitest';
import {
  APP_TABS,
  type AppScreen,
  type AppTab,
  describeTrainerShell,
  INITIAL_SCREEN,
  isSessionExpiryShown,
  readScreenDeckId,
  readScreenGameId,
  readScreenLineName,
  readScreenSkill,
  selectActiveTab,
  selectAppScreenView,
  selectSessionExitScreen,
  selectTabScreen,
  selectTrainingExitScreen,
} from './app-screen.core';

const COACH: AppScreen = { kind: 'coach' };
const TRAIN: AppScreen = { kind: 'train' };
const GAMES: AppScreen = { kind: 'games' };
const GAME: AppScreen = { kind: 'game', gameId: 'game-1' };
const PROGRESS: AppScreen = { kind: 'progress' };
const TRAINING: AppScreen = { kind: 'training-session', skill: 'tactics', gameId: null };
const GAME_TRAINING: AppScreen = {
  kind: 'training-session',
  skill: 'blunders',
  gameId: 'game-1',
};
const REVIEW: AppScreen = { kind: 'review-session', deckId: null };
const DECKS: AppScreen = { kind: 'decks' };
const DECK: AppScreen = { kind: 'deck', deckId: 'albin-countergambit' };
const LINE: AppScreen = {
  kind: 'line-session',
  deckId: 'albin-countergambit',
  lineName: 'Main line',
};
const EXPLORE: AppScreen = { kind: 'explore' };
const CREDITS: AppScreen = { kind: 'credits' };

// @FollowsBlueprint test-pure-unit
describe('the tabs', () => {
  it('are Coach, Train, Games and Progress, and Coach is the screen after every load', () => {
    expect(APP_TABS).toEqual(['coach', 'train', 'games', 'progress']);
    expect(INITIAL_SCREEN).toEqual(COACH);
  });

  it.each<[AppScreen, AppTab | null]>([
    [COACH, 'coach'],
    [TRAIN, 'train'],
    [GAMES, 'games'],
    [GAME, 'games'],
    [PROGRESS, 'progress'],
    [TRAINING, 'train'],
    [REVIEW, 'train'],
    [LINE, 'train'],
    [DECKS, 'train'],
    [DECK, 'train'],
    [EXPLORE, 'train'],
    [CREDITS, null],
  ])('marks the tab the screen %o belongs to', (screen, tab) => {
    expect(selectActiveTab(screen)).toBe(tab);
  });

  it('opens the screen of a tab', () => {
    expect(APP_TABS.map((tab) => selectTabScreen(tab))).toEqual([COACH, TRAIN, GAMES, PROGRESS]);
  });
});

describe('leaving a session', () => {
  it('returns to Coach, or to the deck the review came from', () => {
    expect(selectSessionExitScreen(null)).toEqual(COACH);
    expect(selectSessionExitScreen('vienna-game')).toEqual({ kind: 'deck', deckId: 'vienna-game' });
  });

  it('returns to Train, or to the game the blunders came from', () => {
    expect(selectTrainingExitScreen(null)).toEqual(TRAIN);
    expect(selectTrainingExitScreen('game-1')).toEqual(GAME);
  });
});

describe('what a screen names', () => {
  it('is a deck, a line, a skill, a game, or nothing', () => {
    expect(readScreenDeckId(LINE)).toBe('albin-countergambit');
    expect(readScreenLineName(LINE)).toBe('Main line');
    expect(readScreenLineName(DECK)).toBeNull();
    expect(readScreenDeckId(DECK)).toBe('albin-countergambit');
    expect(readScreenDeckId(REVIEW)).toBeNull();
    expect(readScreenDeckId(COACH)).toBeNull();
    expect(readScreenSkill(TRAINING)).toBe('tactics');
    expect(readScreenSkill(COACH)).toBeNull();
    expect(readScreenGameId(GAME)).toBe('game-1');
    expect(readScreenGameId(GAME_TRAINING)).toBe('game-1');
    expect(readScreenGameId(TRAINING)).toBeNull();
    expect(readScreenGameId(COACH)).toBeNull();
  });
});

describe('selectAppScreenView', () => {
  const deckIds = ['albin-countergambit'];

  it.each([
    COACH,
    TRAIN,
    GAMES,
    GAME,
    PROGRESS,
    TRAINING,
    REVIEW,
    LINE,
    DECKS,
    DECK,
    EXPLORE,
    CREDITS,
  ])('draws the screen asked when the decks loaded: %o', (screen) => {
    expect(selectAppScreenView(screen, true, deckIds)).toBe(screen.kind);
  });

  it.each<AppScreen>([
    { kind: 'deck', deckId: 'gone' },
    { kind: 'review-session', deckId: 'gone' },
    { kind: 'line-session', deckId: 'gone', lineName: null },
  ])('falls back to the list for a deck that is gone: %o', (screen) => {
    expect(selectAppScreenView(screen, true, deckIds)).toBe('decks');
  });

  it.each([COACH, PROGRESS, REVIEW, LINE, DECKS, DECK])(
    'shows the failure on a screen that reads decks: %o',
    (screen) => {
      expect(selectAppScreenView(screen, false, [])).toBe('decks-load-failure');
    },
  );

  it.each([TRAIN, GAMES, GAME, TRAINING, EXPLORE, CREDITS])(
    'still draws a screen that reads no deck: %o',
    (screen) => {
      expect(selectAppScreenView(screen, false, [])).toBe(screen.kind);
    },
  );
});

const SCREENS_WITH_A_BAND = [COACH, TRAIN, GAMES, PROGRESS, DECKS, CREDITS];
const SCREENS_WITHOUT_A_BAND = [GAME, TRAINING, REVIEW, LINE, DECK, EXPLORE];

describe('describeTrainerShell', () => {
  it.each(SCREENS_WITH_A_BAND)('says on %o that the sync is paused', (screen) => {
    expect(describeTrainerShell(screen, 'paused').isSyncPausedShown).toBe(true);
  });

  it.each(SCREENS_WITHOUT_A_BAND)('keeps a band off %o, whose board fills the phone', (screen) => {
    expect(describeTrainerShell(screen, 'paused').isSyncPausedShown).toBe(false);
  });

  it.each(['idle', 'synced', 'expired'] as const)('says nothing while the sync is %s', (status) => {
    expect(describeTrainerShell(COACH, status).isSyncPausedShown).toBe(false);
  });

  it('hides the top bar and the tab bar during a training session only', () => {
    expect(describeTrainerShell(TRAINING, 'synced').room).toBe('false');
    expect(describeTrainerShell(REVIEW, 'synced').room).toBe('true');
    expect(describeTrainerShell(COACH, 'synced').room).toBe('true');
  });
});

describe('isSessionExpiryShown', () => {
  it.each(SCREENS_WITH_A_BAND)('shows on %o that a 401 signed the device out', (screen) => {
    expect(isSessionExpiryShown(screen, 'expired', { signedIn: false })).toBe(true);
  });

  it.each(SCREENS_WITHOUT_A_BAND)('keeps it off %o, whose board fills the phone', (screen) => {
    expect(isSessionExpiryShown(screen, 'expired', { signedIn: false })).toBe(false);
  });

  it('hides it once the operator signed in again, even before a sync completes', () => {
    expect(isSessionExpiryShown(COACH, 'expired', { signedIn: true })).toBe(false);
  });

  it('hides it when the API has not answered the session yet', () => {
    expect(isSessionExpiryShown(COACH, 'expired', undefined)).toBe(false);
  });

  it('hides it for a device that was never signed in or signed out by hand', () => {
    expect(isSessionExpiryShown(COACH, 'idle', { signedIn: false })).toBe(false);
    expect(isSessionExpiryShown(COACH, 'synced', { signedIn: false })).toBe(false);
  });
});
