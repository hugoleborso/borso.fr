import { recordProductEvent, reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';
import { stockfishClient } from '@/opponent/stockfish-client.setup';
import { createGameAnalyser } from './game-analyser.utils';
import { keepGameAnalyses, readGameAnalyses, readGameAnalysesRequest } from './game-analyses.store';
import { replaceAnalysisProgress } from './game-analysis.store';
import { readPlayedGames, readPlayedGamesRequest } from './played-games.store';

const analyser = createGameAnalyser({
  searchPosition: stockfishClient.searchPosition,
  loadGames: async () => {
    await Promise.all([readPlayedGamesRequest(), readGameAnalysesRequest()]);
  },
  listGames: readPlayedGames,
  listAnalyses: readGameAnalyses,
  keepAnalysis: async (analysis) => {
    const merge = await keepGameAnalyses([analysis]);
    recordProductEvent({ name: 'game_analysed', blunderCount: analysis.blunders.length });
    return merge;
  },
  readNow: () => new Date(),
  publish: replaceAnalysisProgress,
  reportError: (error) => {
    reportTaggedError(error, readErrorTags(error));
  },
});

// @FollowsBlueprint browser-edge-module
export const { analyseNextGames, analyseGame } = analyser;
export const stopGameAnalysis = analyser.stop;
