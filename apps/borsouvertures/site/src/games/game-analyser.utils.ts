import {
  COMMANDS_AFTER_A_COMPARISON,
  COMMANDS_BEFORE_A_GAME,
  listComparisonCommands,
  listChosenMovesCommands,
  listScreeningCommands,
  type MoveEvaluation,
  readMoveEvaluations,
  readWinningPercent,
} from '@/opponent/stockfish-analysis.core';
import { readSideToMove, type StockfishPositionSearch } from '@/opponent/stockfish-evaluation.core';
import { parseBestMove } from '@/opponent/uci.utils';
import type { CardId } from '@domain/review-event.core';
import { ANALYSIS_BATCH_SIZE, listGamesToAnalyse } from './analysis-order.core';
import { keepAnsweredBlunders } from './answered-blunders.core';
import { listPositionFens } from './blunder.core';
import type { GameAnalysisProgress } from './game-analysis.types';
import {
  type BestOtherMove,
  gradeGame,
  type GradedGame,
  listComparisons,
  listGapsToConfirm,
  listOtherMoves,
  listPliesToReadFurther,
  listSharpPlies,
  type MoveComparison,
  type ScreenedPosition,
} from './move-grade.core';
import type { GameAnalysis, PlayedGame } from './played-game.types';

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
  releaseEngine: () => void;
  loadGames: () => Promise<void>;
  listGames: () => readonly PlayedGame[];
  listAnalyses: () => readonly GameAnalysis[];
  listAnsweredCardIds: () => ReadonlySet<CardId>;
  countBookPlies: (game: PlayedGame) => number;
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
  ): Promise<string[]> {
    const lines = await options.searchPosition({ ...request, signal: run.controller.signal });
    if (lines === null) throw new AnalysisStoppedError();
    return lines;
  }

  async function screenPositions(
    run: AnalysisRun,
    game: PlayedGame,
    fens: readonly string[],
  ): Promise<ScreenedPosition[]> {
    const screened: ScreenedPosition[] = [];
    for (const [ply, fen] of fens.entries()) {
      const commandsBefore = ply === 0 ? COMMANDS_BEFORE_A_GAME : [];
      const lines = await search(run, {
        commands: [...commandsBefore, ...listScreeningCommands(fen)],
      });
      screened.push({
        readerPercent: readWinningPercent(lines, fen, game.readerSide),
        bestUci: parseBestMove(String(lines.at(-1))),
      });
      run.publish({ donePositions: screened.length });
    }
    return screened;
  }

  async function compareMoves(
    run: AnalysisRun,
    fens: readonly string[],
    comparisons: readonly MoveComparison[],
  ): Promise<Map<number, MoveEvaluation[]>> {
    const evaluationsByPly = new Map<number, MoveEvaluation[]>();
    for (const { ply, movesUci } of comparisons) {
      const fen = String(fens[ply]);
      const lines = await search(run, {
        commands: listComparisonCommands(fen, movesUci),
        commandsAfterSearch: COMMANDS_AFTER_A_COMPARISON,
      });
      evaluationsByPly.set(ply, readMoveEvaluations(lines, fen));
    }
    return evaluationsByPly;
  }

  async function readBestOtherMoves(
    run: AnalysisRun,
    fens: readonly string[],
    plies: readonly number[],
    movesUci: readonly string[],
  ): Promise<Map<number, BestOtherMove>> {
    const bestOtherMoveByPly = new Map<number, BestOtherMove>();
    for (const ply of plies) {
      const fen = String(fens[ply]);
      const otherMoves = listOtherMoves(fen, movesUci[ply]);
      if (otherMoves.length === 0) continue;
      const lines = await search(run, { commands: listChosenMovesCommands(fen, otherMoves) });
      bestOtherMoveByPly.set(ply, {
        moveUci: String(parseBestMove(String(lines.at(-1)))),
        winningPercent: readWinningPercent(lines, fen, readSideToMove(fen)),
      });
    }
    return bestOtherMoveByPly;
  }

  async function readGradedGame(run: AnalysisRun, game: PlayedGame): Promise<GradedGame> {
    const { movesUci } = game;
    const fens = listPositionFens(movesUci);
    const bookPlies = options.countBookPlies(game);
    run.publish({ gameId: game.id, donePositions: 0, totalPositions: fens.length });
    const screened = await screenPositions(run, game, fens);
    const comparisons = listComparisons(game, screened, bookPlies);
    const evaluationsByPly = await compareMoves(run, fens, comparisons);
    const plies = [
      ...listSharpPlies(game, screened, bookPlies).filter((ply) => !evaluationsByPly.has(ply)),
      ...listPliesToReadFurther(game, comparisons, evaluationsByPly, bookPlies),
    ];
    const bestOtherMoveByPly = await readBestOtherMoves(run, fens, plies, movesUci);
    const readings = { game, screened, evaluationsByPly, bestOtherMoveByPly };
    const confirmationsByPly = await compareMoves(run, fens, listGapsToConfirm(readings));
    return gradeGame({ ...readings, confirmationsByPly });
  }

  async function analyseWaitingGames(run: AnalysisRun): Promise<void> {
    let game = run.waitingGames.shift();
    while (game !== undefined) {
      const { id } = game;
      const { blunders, grades } = await readGradedGame(run, game);
      const found = { id, analysedAt: options.readNow().toISOString(), blunders, grades };
      const previous = options.listAnalyses().find((analysis) => analysis.id === id);
      await options.keepAnalysis(
        keepAnsweredBlunders(previous, found, options.listAnsweredCardIds()),
      );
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
    if (holder.run === null) options.releaseEngine();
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
