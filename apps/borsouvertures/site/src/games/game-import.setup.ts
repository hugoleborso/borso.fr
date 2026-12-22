import { recordProductEvent, reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';
import { readPlayerNames } from '@/state/appState';
import { readImportCursor, replaceImportProgress, writeImportCursor } from './game-import.store';
import { createGameImporter } from './game-importer.utils';
import {
  GameImportFailedError,
  type GameSiteConnection,
  LICHESS_PAGE_SIZE,
  readChesscomMonth,
  readChesscomMonths,
  readLichessPage,
} from './game-site.adapter';
import { selectUsableCursor } from './import-cursor.core';
import type { GameSite } from './played-game.types';
import {
  countStoredGames,
  hasStoredGames,
  keepPlayedGames,
  readPlayedGamesRequest,
} from './played-games.store';
import { createSpacedQueue } from './spaced-queue.utils';

const GAP_BETWEEN_REQUESTS_MILLISECONDS = 4000;

const connection: GameSiteConnection = {
  fetch: (url, options) => globalThis.fetch(url, options),
  readIsOnline: () => navigator.onLine,
};

function readNow(): Date {
  return new Date();
}

function waitUnlessStopped(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, milliseconds);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

function yieldToScreen(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.addEventListener(
      'message',
      () => {
        port1.close();
        resolve();
      },
      { once: true },
    );
    port1.start();
    port2.postMessage(null);
  });
}

const importer = createGameImporter({
  lichessPageSize: LICHESS_PAGE_SIZE,
  requests: createSpacedQueue({
    gapMilliseconds: GAP_BETWEEN_REQUESTS_MILLISECONDS,
    readNow,
    wait: waitUnlessStopped,
  }),
  readNow,
  readPlayerName: (site) => readPlayerNames()[site],
  loadCursor: async (site, playerName) => {
    await readPlayedGamesRequest();
    return selectUsableCursor(readImportCursor(site, playerName), hasStoredGames(site, playerName));
  },
  writeCursor: writeImportCursor,
  readChesscomMonths: (playerName, signal) => readChesscomMonths(connection, playerName, signal),
  readChesscomMonth: (playerName, month, signal) =>
    readChesscomMonth(connection, playerName, month, signal),
  readLichessPage: (playerName, range, signal) =>
    readLichessPage(connection, playerName, range, signal),
  storeGames: keepPlayedGames,
  yieldToScreen,
  publish: replaceImportProgress,
  reportFailure: (site, status) => {
    const failure = new GameImportFailedError(site, status);
    reportTaggedError(failure, failure.tags);
  },
  reportError: (error) => {
    reportTaggedError(error, readErrorTags(error));
  },
});

// @FollowsBlueprint browser-edge-module
export async function startGameImport(site: GameSite): Promise<void> {
  const playerName = readPlayerNames()[site];
  await readPlayedGamesRequest();
  const knownCount = countStoredGames(site, playerName);
  await importer.start(site);
  const count = countStoredGames(site, playerName) - knownCount;
  const hasNewGames = count > 0;
  if (hasNewGames) recordProductEvent({ name: 'games_imported', site, count });
}

export const stopGameImport = importer.stop;
export const refreshRecentGames = importer.refresh;
