// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import { readGameBookRequest, readOpeningIndexRequest } from '@/games/game-openings.setup';
import { buildPlayedGame } from '@/games/games.test-utils';
import { keepPlayedGames } from '@/games/played-games.store';
import { openScreen } from '@/navigation/navigation.store';
import { setPlayerName } from '@/state/appState';
import type { TrainingSource } from '@/training/training-card.types';
import { buildChoiceStep, buildTrainingCard, say } from '@/training/training-machine.test-utils';
import {
  listHoldersBelowTheRoot,
  openApplication,
  pressButton,
  selectGamesTab,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const EXAMPLE_DOCUMENT = buildExampleDocument();

const FORK_CARD = buildTrainingCard('word', {
  cardId: 'word:fork',
  skill: 'words',
  board: null,
  steps: [buildChoiceStep({ prompt: say('Fork') })],
  explanation: say('One piece, two targets.'),
});

vi.mock('@/training/content/content-sources.setup', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readWordsSourceRequest: (): Promise<TrainingSource> =>
    Promise.resolve({ listCards: () => [FORK_CARD] }),
}));

function getShell(): Element {
  const shell = document.querySelector('[data-app-scroll]');
  if (shell === null) throw new Error('the shell is not drawn');
  return shell;
}

function turnThePhoneAndBack(): void {
  for (const [width, height] of [
    [844, 390],
    [390, 844],
  ]) {
    act(() => {
      vi.stubGlobal('innerWidth', width);
      vi.stubGlobal('innerHeight', height);
      window.dispatchEvent(new Event('orientationchange'));
      window.dispatchEvent(new Event('resize'));
    });
  }
}

// @FollowsBlueprint test-component-render
describe('a phone turned sideways and back', () => {
  // @FollowsBlueprint test-jsdom-gap-stub
  beforeAll(async () => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
    stubDecksFetch(EXAMPLE_DOCUMENT);
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
    setPlayerName('chesscom', 'invented-reader');
    await keepPlayedGames('invented-reader', [buildPlayedGame()]);
    await Promise.all([readOpeningIndexRequest(), readGameBookRequest()]);
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('holds the tab bar to what scrolls, and the action bar and the sheet to the root', async () => {
    const tabBar = screen.getByRole('navigation');
    expect(getShell().className).toContain('overflow-y-auto');
    expect(tabBar.parentElement).toBe(getShell());
    expect(tabBar.className).toMatch(/^sticky /);

    await pressButton('Settings');
    expect(screen.getByRole('dialog').className).toMatch(/^absolute .*backdrop:absolute /);
    expect(screen.getByRole('dialog').className).not.toMatch(/\d[dls]?vh/);
    await pressButton('Close settings');

    const deckId = EXAMPLE_DOCUMENT.decks[0]?.id ?? '';
    act(() => {
      openScreen({ kind: 'deck', deckId });
    });
    const actionBar =
      screen.getByRole('button', { name: 'Learn' }).parentElement?.parentElement ?? null;
    expect(actionBar?.className).toMatch(/^absolute /);
    expect(listHoldersBelowTheRoot(actionBar)).toEqual([]);
  });

  it('gives the keys of a computer to what scrolls, from the first screen and after each tab', async () => {
    expect(document.activeElement).toBe(getShell());
    await selectGamesTab();
    expect(getShell().contains(document.activeElement)).toBe(true);
  });

  it('keeps the card and the answer of a session', async () => {
    await pressButton('Train');
    await pressButton(/^Words/);
    await userEvent.click(await screen.findByRole('button', { name: 'Attack' }));
    const answered = screen.getByRole('main').innerHTML;
    expect(answered).toContain('One piece, two targets.');
    turnThePhoneAndBack();
    expect(screen.getByRole('main').innerHTML).toBe(answered);
  });

  it('leaves the games where they were, and never moves the page itself', async () => {
    await selectGamesTab();
    expect(screen.getByRole('button', { name: /invented-opponent/ })).toBeDefined();
    getShell().scrollTop = 500;
    const moveThePage = vi.spyOn(Element.prototype, 'scrollTop', 'set');
    turnThePhoneAndBack();
    expect(moveThePage).not.toHaveBeenCalled();
    moveThePage.mockRestore();
    expect(getShell().scrollTop).toBe(500);
  });

  it('comes back to the place of the list after a game is closed', async () => {
    await selectGamesTab();
    getShell().scrollTop = 500;
    await pressButton(/invented-opponent/);
    getShell().scrollTop = 0;
    await pressButton(/^Back/);
    expect(getShell().scrollTop).toBe(500);
  });
});
