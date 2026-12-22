import {
  COMMANDS_AFTER_A_COMPARISON,
  listComparisonCommands,
  listScreeningCommands,
  readMoveEvaluations,
  readWinningPercent,
} from '@/opponent/stockfish-analysis.core';
import {
  STOCKFISH_SEARCH_STOPPED_ERROR_NAME,
  type StockfishPositionSearch,
} from '@/opponent/stockfish-evaluation.core';
import { ANALYSIS_BATCH_SIZE, listGamesToAnalyse } from './analysis-order.core';
import { decideBlunder, listBlunderCandidates, listPositionFens } from './blunder.core';
import type { GameAnalysisProgress } from './game-analysis.types';
import type { GameAnalysis, GameBlunder, PlayedGame } from './played-game.types';

const ATTEMPTS_PER_SEARCH = 3;

export const IDLE_ANALYSIS_PROGRESS: GameAnalysisProgress = {
  status: 'idle',
  gameId: null,
  doneGames: 0,
  totalGames: 0,
  donePositions: 0,
  totalPositions: 0,
};

export interface GameAnalyserOptions {
  searchPosition: (search: StockfishPositionSearch) => Promise<string[] | null>;
  loadGames: () => Promise<void>;
  listGames: () => readonly PlayedGame[];
  listAnalyses: () => readonly GameAnalysis[];
  keepAnalysis: (analysis: GameAnalysis) => Promise<unknown>;
  readNow: () => Date;
  publish: (progress: GameAnalysisProgress) => void;
  reportError: (error: unknown) => void;
}

export interface GameAnalyser {
  analyseNextGames: (count?: number) => Promise<void>;
  analyseGame: (gameId: string) => Promise<void>;
  stop: () => void;
}

interface AnalysisRun {
  controller: AbortController;
  waitingGames: PlayedGame[];
  readProgress: () => GameAnalysisProgress;
  publish: (change: Partial<GameAnalysisProgress>) => void;
}

class AnalysisStoppedError extends Error {}

function isSearchInterrupted(error: unknown): boolean {
  return error instanceof Error && error.name === STOCKFISH_SEARCH_STOPPED_ERROR_NAME;
}

// @FollowsBlueprint utils-pure-module
export function createGameAnalyser(options: GameAnalyserOptions): GameAnalyser {
  const holder: { run: AnalysisRun | null } = { run: null };

  function createRun(waitingGames: PlayedGame[]): AnalysisRun {
    let progress: GameAnalysisProgress = {
      ...IDLE_ANALYSIS_PROGRESS,
      status: 'running',
      totalGames: waitingGames.length,
    };
    const run: AnalysisRun = {
      controller: new AbortController(),
      waitingGames,
      readProgress: () => progress,
      publish: (change) => {
        progress = { ...progress, ...change };
        if (holder.run === run || holder.run === null) options.publish(progress);
      },
    };
    return run;
  }

  async function search(
    run: AnalysisRun,
    request: Omit<StockfishPositionSearch, 'signal'>,
    attemptsLeft = ATTEMPTS_PER_SEARCH,
  ): Promise<string[]> {
    try {
      const lines = await options.searchPosition({ ...request, signal: run.controller.signal });
      if (lines === null) throw new AnalysisStoppedError();
      return lines;
    } catch (error) {
      if (attemptsLeft === 1 || !isSearchInterrupted(error)) throw error;
      return await search(run, request, attemptsLeft - 1);
    }
  }

  async function screenPositions(
    run: AnalysisRun,
    game: PlayedGame,
    fens: readonly string[],
  ): Promise<number[]> {
    const percents: (number | null)[] = [];
    for (const fen of fens) {
      const lines = await search(run, { commands: listScreeningCommands(fen) });
      percents.push(readWinningPercent(lines, fen, game.readerSide));
      run.publish({ donePositions: percents.length });
    }
    return listBlunderCandidates(percents, game.readerSide);
  }

  async function listBlundersOfGame(run: AnalysisRun, game: PlayedGame): Promise<GameBlunder[]> {
    const fens = listPositionFens(game.movesUci);
    run.publish({ gameId: game.id, donePositions: 0, totalPositions: fens.length });
    const candidatePlies = new Set(await screenPositions(run, game, fens));
    const blunders: (GameBlunder | null)[] = [];
    for (const [ply, fen] of fens.entries()) {
      if (!candidatePlies.has(ply)) continue;
      const lines = await search(run, {
        commands: listComparisonCommands(fen),
        commandsAfterSearch: COMMANDS_AFTER_A_COMPARISON,
      });
      blunders.push(decideBlunder(game, ply, readMoveEvaluations(lines, fen)));
    }
    return blunders.filter((blunder) => blunder !== null);
  }

  async function analyseWaitingGames(run: AnalysisRun): Promise<void> {
    let game = run.waitingGames.shift();
    while (game !== undefined) {
      const blunders = await listBlundersOfGame(run, game);
      await options.keepAnalysis({
        id: game.id,
        analysedAt: options.readNow().toISOString(),
        blunders,
      });
      run.publish({ doneGames: run.readProgress().doneGames + 1 });
      game = run.waitingGames.shift();
    }
  }

  function settle(run: AnalysisRun, error: unknown): void {
    const isStopped = error instanceof AnalysisStoppedError;
    if (!isStopped) options.reportError(error);
    run.publish({ status: isStopped ? 'stopped' : 'failed' });
  }

  async function runAnalysis(waitingGames: PlayedGame[]): Promise<void> {
    const run = createRun(waitingGames);
    holder.run = run;
    try {
      await analyseWaitingGames(run);
      run.publish({ status: 'done' });
    } catch (error) {
      settle(run, error);
    }
    if (holder.run === run) holder.run = null;
  }

  async function analyse(
    selectWaitingGames: (games: PlayedGame[], alreadyWaiting: PlayedGame[]) => PlayedGame[],
  ): Promise<void> {
    await options.loadGames();
    const { run } = holder;
    const games = listGamesToAnalyse(options.listGames(), options.listAnalyses()).filter(
      (game) => game.id !== run?.readProgress().gameId,
    );
    const waitingGames = selectWaitingGames(games, run?.waitingGames ?? []);
    if (run !== null) {
      run.waitingGames = waitingGames;
      run.publish({ totalGames: run.readProgress().doneGames + 1 + waitingGames.length });
    } else if (waitingGames.length > 0) {
      await runAnalysis(waitingGames);
    }
  }

  return {
    analyseNextGames: (count = ANALYSIS_BATCH_SIZE) =>
      analyse((games, alreadyWaiting) => {
        const waitingIds = new Set(alreadyWaiting.map((game) => game.id));
        const newGames = games.filter((game) => !waitingIds.has(game.id));
        return [...alreadyWaiting, ...newGames.slice(0, count)];
      }),
    analyseGame: (gameId) =>
      analyse((games, alreadyWaiting) => [
        ...games.filter((game) => game.id === gameId),
        ...alreadyWaiting.filter((game) => game.id !== gameId),
      ]),
    stop: () => {
      holder.run?.controller.abort();
      holder.run = null;
    },
  };
}
