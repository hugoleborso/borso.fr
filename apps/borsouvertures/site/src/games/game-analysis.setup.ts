import { readDecksRequest } from '@/decks/decks-resource.setup';
import { recordProductEvent, reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';
import { stockfishClient } from '@/opponent/stockfish-client.setup';
import { readDeckLineLog, readDeckLineLogRequest } from '@/personal-deck/deck-line-log.store';
import { buildPersonalDecks, replayPersonalLines } from '@/personal-deck/personal-deck.core';
import { readReviewLog, readReviewLogRequest } from '@/review/review-log.store';
import { createGameAnalyser } from './game-analyser.utils';
import { keepGameAnalyses, readGameAnalyses, readGameAnalysesRequest } from './game-analyses.store';
import { addDecksToBook, countBookPlies, type GameBook } from './game-book.core';
import { readGameBookRequest } from './game-openings.setup';
import { selectAnsweredCardIds } from './game-page.core';
import { replaceAnalysisProgress } from './game-analysis.store';
import { readPlayedGames, readPlayedGamesRequest } from './played-games.store';

const holder: { book: GameBook } = { book: new Map() };

async function loadBook(): Promise<GameBook> {
  const [listsBook, { decks }] = await Promise.all([
    readGameBookRequest(),
    readDecksRequest(),
    readDeckLineLogRequest(),
  ]);
  const personalLines = replayPersonalLines(readDeckLineLog().events, new Date());
  return addDecksToBook(listsBook, [...decks, ...buildPersonalDecks(personalLines)]);
}

function reportAnalysisError(error: unknown): void {
  reportTaggedError(error, readErrorTags(error));
}

async function loadBookOrNone(): Promise<GameBook> {
  try {
    return await loadBook();
  } catch (error) {
    reportAnalysisError(error);
    return new Map();
  }
}

const analyser = createGameAnalyser({
  searchPosition: stockfishClient.searchPosition,
  loadGames: async () => {
    const [book] = await Promise.all([
      loadBookOrNone(),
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
