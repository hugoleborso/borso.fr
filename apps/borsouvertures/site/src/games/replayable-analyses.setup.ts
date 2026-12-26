import { readDecksRequest } from '@/decks/decks-resource.setup';
import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { readErrorTags } from '@/observability/error-reporting.core';
import { readDeckLineLog, readDeckLineLogRequest } from '@/personal-deck/deck-line-log.store';
import { buildPersonalDecks, replayPersonalLines } from '@/personal-deck/personal-deck.core';
import { readReviewLog, readReviewLogRequest } from '@/review/review-log.store';
import { readGameAnalyses } from './game-analyses.store';
import { addDecksToBook, type GameBook } from './game-book.core';
import { readGameBookRequest } from './game-openings.setup';
import { selectAnsweredCardIds } from './game-page.core';
import type { GameAnalysis } from './played-game.types';
import { readPlayedGames } from './played-games.store';
import { listReplayableAnalyses } from './replayable-analyses.core';

const EMPTY_BOOK: GameBook = new Map();

const holder: { book: GameBook } = { book: EMPTY_BOOK };

async function loadBook(): Promise<GameBook> {
  const [listsBook, { decks }] = await Promise.all([
    readGameBookRequest(),
    readDecksRequest(),
    readDeckLineLogRequest(),
  ]);
  const personalLines = replayPersonalLines(readDeckLineLog().events, new Date());
  return addDecksToBook(listsBook, [...decks, ...buildPersonalDecks(personalLines)]);
}

// @FollowsBlueprint browser-edge-module
export async function loadCurrentBook(): Promise<GameBook> {
  try {
    holder.book = await loadBook();
  } catch (error) {
    reportTaggedError(error, readErrorTags(error));
    holder.book = EMPTY_BOOK;
  }
  return holder.book;
}

export async function loadBookOfAnalyses(): Promise<void> {
  if (readGameAnalyses().length === 0) return;
  await Promise.all([loadCurrentBook(), readReviewLogRequest()]);
}

export function readReplayableAnalyses(): GameAnalysis[] {
  const answeredCardIds = selectAnsweredCardIds(readReviewLog().events);
  return listReplayableAnalyses(
    readPlayedGames(),
    readGameAnalyses(),
    holder.book,
    answeredCardIds,
  );
}
