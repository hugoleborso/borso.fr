import { recordProductEvent, reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';
import { gameAnalysisStockfishClient } from '@/opponent/stockfish-client.setup';
import { readReviewLog, readReviewLogRequest } from '@/review/review-log.store';
import { createGameAnalyser } from './game-analyser.utils';
import { keepGameAnalyses, readGameAnalyses, readGameAnalysesRequest } from './game-analyses.store';
import { countBookPlies, type GameBook } from './game-book.core';
import { selectAnsweredCardIds } from './game-page.core';
import { replaceAnalysisProgress } from './game-analysis.store';
import { readPlayedGames, readPlayedGamesRequest } from './played-games.store';
import { loadCurrentBook } from './replayable-analyses.setup';

const holder: { book: GameBook } = { book: new Map() };

function reportAnalysisError(error: unknown): void {
  reportTaggedError(error, readErrorTags(error));
}

const analyser = createGameAnalyser({
  searchPosition: gameAnalysisStockfishClient.searchPosition,
  releaseEngine: gameAnalysisStockfishClient.stop,
  loadGames: async () => {
    const [book] = await Promise.all([
      loadCurrentBook(),
      readPlayedGamesRequest(),
      readGameAnalysesRequest(),
      readReviewLogRequest(),
    ]);
    holder.book = book;
  },
  listGames: readPlayedGames,
  listAnalyses: readGameAnalyses,
  listAnsweredCardIds: () => selectAnsweredCardIds(readReviewLog().events),
  countBookPlies: ({ movesUci }) => countBookPlies(movesUci, holder.book),
  keepAnalysis: async (analysis) => {
    const merge = await keepGameAnalyses([analysis]);
    const missCount = analysis.blunders.filter(({ kind }) => kind === 'miss').length;
    recordProductEvent({
      name: 'game_analysed',
      blunderCount: analysis.blunders.length - missCount,
      missCount,
    });
    return merge;
  },
  readNow: () => new Date(),
  publish: replaceAnalysisProgress,
  reportError: reportAnalysisError,
});

// @FollowsBlueprint browser-edge-module
export const { analyseNextGames, analyseGame } = analyser;
export const stopGameAnalysis = analyser.stop;
