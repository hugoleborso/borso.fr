import type { EventLogMerge } from '@/lib/event-log.store';
import type {
  ChesscomMonth,
  CreationRange,
  GameCandidate,
  LichessPage,
  SiteFailure,
  SiteRead,
} from './game-site.types';
import type { GameImportProgress } from './game-import.types';
import {
  buildImportProgress,
  canResumeImport,
  completeImport,
  type ImportCursor,
  isRefreshDue,
  listMonthsToRead,
  listRecentMonths,
  openNewestGap,
  recordMonthRead,
  recordPageRead,
  REFRESH_GAP_AFTER_A_FAILURE_MINUTES,
  REFRESH_GAP_MINUTES,
  scheduleNextRefresh,
} from './import-cursor.core';
import type { GameSite, PlayedGame } from './played-game.types';
import { isPlayerNameWellFormed } from './player-name.core';
import type { SpacedQueue } from './spaced-queue.utils';

export interface GameImporterOptions {
  lichessPageSize: number;
  requests: SpacedQueue;
  readNow: () => Date;
  readPlayerName: (site: GameSite) => string;
  loadCursor: (site: GameSite, playerName: string) => Promise<ImportCursor>;
  writeCursor: (site: GameSite, playerName: string, cursor: ImportCursor) => void;
  readChesscomMonths: (playerName: string, signal: AbortSignal) => Promise<SiteRead<string[]>>;
  readChesscomMonth: (
    playerName: string,
    month: string,
    signal: AbortSignal,
  ) => Promise<SiteRead<ChesscomMonth>>;
  readLichessPage: (
    playerName: string,
    range: CreationRange,
    signal: AbortSignal,
  ) => Promise<SiteRead<LichessPage>>;
  storeGames: (playerName: string, games: PlayedGame[]) => Promise<EventLogMerge>;
  yieldToScreen: () => Promise<void>;
  publish: (site: GameSite, progress: GameImportProgress) => void;
  reportFailure: (site: GameSite, status: string) => void;
  reportError: (error: unknown) => void;
}

export interface GameImporter {
  start: (site: GameSite) => Promise<void>;
  stop: (site: GameSite) => void;
  refresh: (now: Date) => Promise<void>;
}

interface ImportRun {
  site: GameSite;
  playerName: string;
  signal: AbortSignal;
  readCursor: () => ImportCursor;
  moveCursor: (cursor: ImportCursor) => void;
  keepCursor: () => void;
  forgetLaterCursors: () => void;
  delayRefresh: (gapMinutes: number) => void;
}

interface ActiveImport {
  playerName: string;
  controller: AbortController;
}

interface ImportPage {
  candidates: GameCandidate[];
  cursor: ImportCursor;
  isMissing: boolean;
  readSteps: number;
  totalSteps: number | null;
}

type OnPage = (page: ImportPage, gameCount: number) => void;

type ImportPages = AsyncGenerator<ImportPage, SiteFailure | null>;

type PageReader = (run: ImportRun) => ImportPages;

const MISSING_MONTH_STATUS = '404';
const GAME_SITES: readonly GameSite[] = ['chesscom', 'lichess'];

// @FollowsBlueprint utils-pure-module
export function createGameImporter(options: GameImporterOptions): GameImporter {
  const lastRunBySite: Record<GameSite, Promise<unknown>> = {
    chesscom: Promise.resolve(),
    lichess: Promise.resolve(),
  };
  const importBySite: Record<GameSite, ActiveImport | null> = { chesscom: null, lichess: null };

  async function* readMonths(run: ImportRun, months: readonly string[]): ImportPages {
    for (const [index, month] of months.entries()) {
      const read = await options.requests.run(
        () => options.readChesscomMonth(run.playerName, month, run.signal),
        run.signal,
      );
      if (read.outcome !== 'read') return read;
      const position = { readSteps: index + 1, totalSteps: months.length };
      if (read.value.kind === 'listed') {
        const cursor = recordMonthRead(run.readCursor(), month, options.readNow());
        yield { candidates: read.value.candidates, cursor, isMissing: false, ...position };
      } else {
        yield { candidates: [], cursor: run.readCursor(), isMissing: true, ...position };
      }
    }
    return null;
  }

  async function* readLichessGap(run: ImportRun, readSteps: number): ImportPages {
    for (const gap of run.readCursor().gaps.slice(0, 1)) {
      const read = await options.requests.run(
        () => options.readLichessPage(run.playerName, gap, run.signal),
        run.signal,
      );
      if (read.outcome !== 'read') return read;
      const { candidates, createdAts } = read.value;
      const cursor = recordPageRead(run.readCursor(), createdAts, options.lichessPageSize);
      yield { candidates, cursor, isMissing: false, readSteps, totalSteps: null };
    }
    return null;
  }

  async function* readWholeChesscom(run: ImportRun): ImportPages {
    const months = await options.requests.run(
      () => options.readChesscomMonths(run.playerName, run.signal),
      run.signal,
    );
    if (months.outcome !== 'read') return months;
    run.moveCursor({ ...run.readCursor(), isComplete: false });
    const failure = yield* readMonths(run, listMonthsToRead(months.value, run.readCursor()));
    if (failure === null) run.moveCursor(completeImport(run.readCursor()));
    return failure;
  }

  async function* readWholeLichess(run: ImportRun): ImportPages {
    run.moveCursor(openNewestGap(run.readCursor()));
    let readSteps = 0;
    while (run.readCursor().gaps.length > 0) {
      readSteps += 1;
      const failure = yield* readLichessGap(run, readSteps);
      if (failure !== null) return failure;
    }
    return null;
  }

  async function* readRecentLichess(run: ImportRun): ImportPages {
    run.moveCursor(openNewestGap(run.readCursor()));
    return yield* readLichessGap(run, 1);
  }

  const wholeReaderBySite: Record<GameSite, PageReader> = {
    chesscom: readWholeChesscom,
    lichess: readWholeLichess,
  };
  const recentReaderBySite: Record<GameSite, PageReader> = {
    chesscom: (run) => readMonths(run, listRecentMonths(options.readNow())),
    lichess: readRecentLichess,
  };

  function createRun(
    { site, playerName, signal }: Pick<ImportRun, 'site' | 'playerName' | 'signal'>,
    startCursor: ImportCursor,
  ): ImportRun {
    const held = { cursor: startCursor, keptCursor: startCursor, isEveryGameKept: true };
    function keepCursor(): void {
      if (held.isEveryGameKept) held.keptCursor = held.cursor;
      options.writeCursor(site, playerName, held.keptCursor);
    }
    return {
      site,
      playerName,
      signal,
      readCursor: () => held.cursor,
      moveCursor: (cursor) => {
        held.cursor = cursor;
      },
      keepCursor,
      forgetLaterCursors: () => {
        held.isEveryGameKept = false;
      },
      delayRefresh: (gapMinutes) => {
        const now = options.readNow();
        held.cursor = scheduleNextRefresh(held.cursor, now, gapMinutes);
        held.keptCursor = scheduleNextRefresh(held.keptCursor, now, gapMinutes);
        keepCursor();
      },
    };
  }

  async function buildGames(run: ImportRun, candidates: GameCandidate[]): Promise<PlayedGame[]> {
    const games: PlayedGame[] = [];
    for (const buildGame of candidates) {
      if (run.signal.aborted) break;
      const game = buildGame();
      if (game !== null) games.push(game);
      await options.yieldToScreen();
    }
    return games;
  }

  async function keepEveryPage(
    run: ImportRun,
    pages: ImportPages,
    onPage: OnPage,
  ): Promise<SiteFailure | null> {
    let step = await pages.next();
    while (step.done !== true) {
      const games = await buildGames(run, step.value.candidates);
      if (run.signal.aborted) return { outcome: 'stopped' };
      const storage = await options.storeGames(run.playerName, games);
      if (storage === 'in-memory-only') run.forgetLaterCursors();
      run.moveCursor(step.value.cursor);
      run.keepCursor();
      onPage(step.value, games.length);
      step = await pages.next();
    }
    run.keepCursor();
    return step.value;
  }

  async function readSite(
    run: ImportRun,
    readPages: PageReader,
    onPage: OnPage,
  ): Promise<SiteFailure | null> {
    run.delayRefresh(REFRESH_GAP_MINUTES);
    const failure = await keepEveryPage(run, readPages(run), onPage);
    if (failure === null || !('status' in failure)) return failure;
    options.reportFailure(run.site, failure.status);
    run.delayRefresh(REFRESH_GAP_AFTER_A_FAILURE_MINUTES);
    return failure;
  }

  async function openRun(
    site: GameSite,
    playerName: string,
    signal: AbortSignal,
  ): Promise<ImportRun> {
    const cursor = await options.loadCursor(site, playerName);
    return createRun({ site, playerName, signal }, cursor);
  }

  async function runImport(site: GameSite, active: ActiveImport): Promise<void> {
    let progress = buildImportProgress(active.playerName, 'running');
    function publish(change: Partial<GameImportProgress>): void {
      progress = { ...progress, ...change };
      if (importBySite[site] === active) options.publish(site, progress);
    }
    try {
      const run = await openRun(site, active.playerName, active.controller.signal);
      const failure = await readSite(run, wholeReaderBySite[site], (page, gameCount) => {
        if (page.isMissing) options.reportFailure(site, MISSING_MONTH_STATUS);
        publish({
          gameCount: progress.gameCount + gameCount,
          readSteps: page.readSteps,
          totalSteps: page.totalSteps,
        });
      });
      publish({
        status: failure?.outcome ?? 'imported',
        canResume: canResumeImport(run.readCursor()),
      });
    } catch (error) {
      options.reportError(error);
      publish({ status: 'unreadable' });
    }
    if (importBySite[site] === active) importBySite[site] = null;
  }

  async function refreshSite(site: GameSite, playerName: string, now: Date): Promise<void> {
    try {
      const run = await openRun(site, playerName, new AbortController().signal);
      if (!isRefreshDue(run.readCursor(), now)) return;
      await readSite(run, recentReaderBySite[site], () => undefined);
    } catch (error) {
      options.reportError(error);
    }
  }

  function runAfterThePrevious(site: GameSite, job: () => Promise<void>): Promise<void> {
    const queued = lastRunBySite[site].then(job);
    lastRunBySite[site] = queued;
    return queued;
  }

  async function start(site: GameSite): Promise<void> {
    const playerName = options.readPlayerName(site);
    if (playerName === '' || importBySite[site]?.playerName === playerName) return;
    importBySite[site]?.controller.abort();
    if (!isPlayerNameWellFormed(playerName)) {
      importBySite[site] = null;
      options.publish(site, buildImportProgress(playerName, 'unknown-player'));
      return;
    }
    const active: ActiveImport = { playerName, controller: new AbortController() };
    importBySite[site] = active;
    options.publish(site, buildImportProgress(playerName, 'running'));
    await runAfterThePrevious(site, () => runImport(site, active));
  }

  return {
    start,
    stop: (site) => {
      importBySite[site]?.controller.abort();
    },
    refresh: async (now) => {
      const refreshes = GAME_SITES.map(async (site) => {
        const playerName = options.readPlayerName(site);
        if (importBySite[site] !== null || !isPlayerNameWellFormed(playerName)) return;
        await runAfterThePrevious(site, () => refreshSite(site, playerName, now));
      });
      await Promise.all(refreshes);
    },
  };
}
