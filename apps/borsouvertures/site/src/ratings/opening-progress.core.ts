import type { PlayedGame } from '@/games/played-game.types';
import {
  type GameResults,
  projectOpeningPerformances,
  type TimeClassView,
} from './opening-performance.core';
import { mapOpeningNameById, type OpeningByKey, pickOpeningIds } from './opening-record.core';

const OTHER_OPENINGS_ID = 'other-openings';

export interface OpeningProgressInput {
  games: readonly PlayedGame[];
  openingByGameId: OpeningByKey;
  view: TimeClassView;
}

export interface OpeningProgressRow {
  openingId: string;
  openingName: string | null;
  results: GameResults;
}

export interface OpeningProgress {
  games: GameResults;
  recentGames: GameResults;
  rows: OpeningProgressRow[];
}

// @FollowsBlueprint core-projection
export function projectOpeningProgress(input: OpeningProgressInput): OpeningProgress {
  const { games, openingByGameId, view } = input;
  const openingIdByGameId = pickOpeningIds(openingByGameId);
  const { all, recent, openings } = projectOpeningPerformances(
    games,
    new Map(games.map((game) => [game.id, openingIdByGameId.get(game.id) ?? OTHER_OPENINGS_ID])),
    view,
  );
  const nameById = mapOpeningNameById([openingByGameId]);
  return {
    games: all,
    recentGames: recent,
    rows: openings.map((opening) => ({
      openingId: opening.openingId,
      openingName: nameById.get(opening.openingId) ?? null,
      results: opening,
    })),
  };
}

function foldForSearch(text: string): string {
  return text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase();
}

export interface OpeningListView<Row> {
  shownRows: Row[];
  isNothingFound: boolean;
  canShowMore: boolean;
}

export function describeOpeningList<Row extends { name: string }>(
  rows: readonly Row[],
  search: string,
  countWhenIdle: number,
): OpeningListView<Row> {
  const wanted = foldForSearch(search.trim());
  const isIdle = wanted === '';
  const shownRows = isIdle
    ? rows.slice(0, countWhenIdle)
    : rows.filter((row) => foldForSearch(row.name).includes(wanted));
  return {
    shownRows,
    isNothingFound: shownRows.length === 0,
    canShowMore: isIdle && rows.length > countWhenIdle,
  };
}
