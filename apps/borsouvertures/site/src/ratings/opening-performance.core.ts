import type { PlayedGame, TimeClass } from '@/games/played-game.types';
import { groupByKnownKey } from './group-by-key.utils';

export const RECENT_GAMES = 20;

const FEWEST_MOVES_TO_COUNT = 10;
const PLIES_PER_MOVE = 2;
const VIRTUAL_DRAWS = 4;
const POINTS_PER_WIN_SHARE = 400;
const FULL_PERCENT = 100;

export type TimeClassView = TimeClass | 'all';

export interface GameResults {
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface OpeningPerformance extends GameResults {
  openingId: string;
  performanceMinusOwnRating: number;
}

export interface OpeningPerformances {
  all: GameResults;
  recent: GameResults;
  openings: OpeningPerformance[];
}

export function hasEnoughMovesToCount(game: Pick<PlayedGame, 'movesUci'>): boolean {
  return Math.ceil(game.movesUci.length / PLIES_PER_MOVE) >= FEWEST_MOVES_TO_COUNT;
}

export function listGamesNewestFirst(games: readonly PlayedGame[]): PlayedGame[] {
  return games.toSorted(
    (left, right) =>
      Date.parse(right.endedAt) - Date.parse(left.endedAt) || left.id.localeCompare(right.id, 'en'),
  );
}

function computeAverage(games: readonly PlayedGame[], read: (game: PlayedGame) => number): number {
  return games.reduce((sum, game) => sum + read(game), 0) / games.length;
}

function countResults(games: readonly PlayedGame[]): GameResults {
  const wins = games.filter((game) => game.outcome === 'won').length;
  const losses = games.filter((game) => game.outcome === 'lost').length;
  return { games: games.length, wins, draws: games.length - wins - losses, losses };
}

export function computeWinPercent({ wins, games }: GameResults): number {
  return Math.round((FULL_PERCENT * wins) / games);
}

function projectOpeningPerformance(
  openingId: string,
  games: readonly PlayedGame[],
): OpeningPerformance {
  const counts = countResults(games);
  const edge =
    computeAverage(games, (game) => game.opponentRating - game.readerRating) +
    (POINTS_PER_WIN_SHARE * (counts.wins - counts.losses)) / (games.length + VIRTUAL_DRAWS);
  return { openingId, ...counts, performanceMinusOwnRating: Math.round(edge) };
}

// @FollowsBlueprint core-projection
export function projectOpeningPerformances(
  games: readonly PlayedGame[],
  openingIdByGameId: ReadonlyMap<string, string>,
  view: TimeClassView,
): OpeningPerformances {
  const counted = listGamesNewestFirst(
    games.filter(hasEnoughMovesToCount).filter((game) => view === 'all' || game.timeClass === view),
  );
  const gamesByOpeningId = groupByKnownKey(counted, (game) => openingIdByGameId.get(game.id));
  const openings = [...gamesByOpeningId]
    .map(([openingId, openingGames]) => projectOpeningPerformance(openingId, openingGames))
    .toSorted(
      (left, right) =>
        right.games - left.games || left.openingId.localeCompare(right.openingId, 'en'),
    );
  return {
    all: countResults(counted),
    recent: countResults(counted.slice(0, RECENT_GAMES)),
    openings,
  };
}
