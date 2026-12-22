import type { PlayedGame, TimeClass } from '@/games/played-game.types';
import { groupByKnownKey } from './group-by-key.utils';

export const KNOWN_PERFORMANCE_GAMES = 5;
export const SETTLED_PERFORMANCE_GAMES = 15;
export const RECENT_GAMES = 20;

const FEWEST_MOVES_TO_COUNT = 10;
const PLIES_PER_MOVE = 2;
const VIRTUAL_DRAWS = 4;
const POINTS_PER_WIN_SHARE = 400;

const TIME_CLASSES_BY_ANCHOR_PREFERENCE: readonly TimeClass[] = [
  'rapid',
  'blitz',
  'daily',
  'bullet',
];

export type TimeClassView = TimeClass | 'all';

export interface GamePerformance {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  performance: number | null;
  performanceMinusOwnRating: number | null;
  anchorTimeClass: TimeClass | null;
  hasMixedTimeClasses: boolean;
  isProvisional: boolean;
}

export interface OpeningPerformance extends GamePerformance {
  openingId: string;
}

export interface OpeningPerformances {
  all: GamePerformance;
  recent: GamePerformance;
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

function listTimeClassGroups(games: readonly PlayedGame[]) {
  return TIME_CLASSES_BY_ANCHOR_PREFERENCE.map((timeClass) => ({
    timeClass,
    games: games.filter((game) => game.timeClass === timeClass),
  }))
    .filter((group) => group.games.length > 0)
    .toSorted((left, right) => right.games.length - left.games.length);
}

export function projectGamePerformance(games: readonly PlayedGame[]): GamePerformance {
  const wins = games.filter((game) => game.outcome === 'won').length;
  const losses = games.filter((game) => game.outcome === 'lost').length;
  const groups = listTimeClassGroups(games);
  const anchor = games.length < KNOWN_PERFORMANCE_GAMES ? undefined : groups[0];
  const record = {
    games: games.length,
    wins,
    draws: games.length - wins - losses,
    losses,
    hasMixedTimeClasses: groups.length > 1,
    isProvisional: games.length < SETTLED_PERFORMANCE_GAMES,
  };
  if (anchor === undefined) {
    return { ...record, performance: null, performanceMinusOwnRating: null, anchorTimeClass: null };
  }
  const edge =
    computeAverage(games, (game) => game.opponentRating - game.readerRating) +
    (POINTS_PER_WIN_SHARE * (wins - losses)) / (games.length + VIRTUAL_DRAWS);
  return {
    ...record,
    performance: Math.round(computeAverage(anchor.games, (game) => game.readerRating) + edge),
    performanceMinusOwnRating: Math.round(edge),
    anchorTimeClass: anchor.timeClass,
  };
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
    .map(([openingId, openingGames]) => ({ openingId, ...projectGamePerformance(openingGames) }))
    .toSorted(
      (left, right) =>
        right.games - left.games || left.openingId.localeCompare(right.openingId, 'en'),
    );
  return {
    all: projectGamePerformance(counted),
    recent: projectGamePerformance(counted.slice(0, RECENT_GAMES)),
    openings,
  };
}
