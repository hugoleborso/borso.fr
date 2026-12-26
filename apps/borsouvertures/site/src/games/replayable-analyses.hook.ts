import { use, useMemo } from 'react';
import { readDecksRequest } from '@/decks/decks-resource.setup';
import { usePersonalDecks } from '@/personal-deck/personal-decks.hook';
import { useReviewLog } from '@/review/review-log.store';
import { useGameAnalyses } from './game-analyses.store';
import { addDecksToBook } from './game-book.core';
import { readGameBookRequest } from './game-openings.setup';
import { selectAnsweredCardIds } from './game-page.core';
import type { GameAnalysis } from './played-game.types';
import { usePlayedGames } from './played-games.store';
import { listReplayableAnalyses } from './replayable-analyses.core';

const NO_BOOK_REQUEST = Promise.resolve<Awaited<ReturnType<typeof readGameBookRequest>>>(new Map());

const BOOK_REQUEST_BY_NEED = {
  true: readGameBookRequest,
  false: () => NO_BOOK_REQUEST,
} as const;

// @FollowsBlueprint hook-external-store
export function useReplayableAnalyses(): GameAnalysis[] {
  const games = usePlayedGames();
  const analyses = useGameAnalyses();
  const { events } = useReviewLog();
  const { decks } = use(readDecksRequest());
  const personalDecks = usePersonalDecks();
  const listsBook = use(BOOK_REQUEST_BY_NEED[`${analyses.length > 0}`]());
  const book = useMemo(
    () => addDecksToBook(listsBook, [...decks, ...personalDecks]),
    [listsBook, decks, personalDecks],
  );
  return useMemo(
    () => listReplayableAnalyses(games, analyses, book, selectAnsweredCardIds(events)),
    [games, analyses, book, events],
  );
}
