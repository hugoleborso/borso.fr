import type { GameAnalysis, PlayedGame, TimeClass } from '@/games/played-game.types';
import { hasEnoughMovesToCount, listGamesNewestFirst } from '@/ratings/opening-performance.core';

export const CLOCK_GAMES_READ = 50;

const CLOCKED_TIME_CLASSES: ReadonlySet<TimeClass> = new Set(['blitz', 'rapid']);
const FEWEST_TIMEOUTS_IN_A_GOOD_POSITION = 3;
const FEWEST_GAMES_FOR_TIMEOUTS = 20;
const MANY_TIMEOUTS_PERCENT = 10;
const LOST_WINNING_PERCENT = 20;
const FEWEST_TIMED_BLUNDERS = 10;
const HASTY_BLUNDERS_PERCENT = 50;
const HASTY_SECONDS = 5;
const MUCH_TIME_LEFT_SHARE = 0.5;
const FEWEST_GAMES_FOR_THE_START = 10;
const SLOW_START_PERCENT = 50;
const START_MOVES = 15;
const PLIES_PER_MOVE = 2;
const PERCENT = 100;

export type ClockSignalKind =
  | 'timeouts-in-good-positions'
  | 'many-timeouts'
  | 'hasty-blunders'
  | 'slow-start';

export interface ClockSignal {
  kind: ClockSignalKind;
  figure: number;
  total: number;
}

interface TimedGame extends PlayedGame {
  initialSeconds: number;
  clockSecondsByPly: number[];
}

interface TimedMove {
  secondsBefore: number;
  secondsSpent: number;
  secondsAfter: number;
}

function computePercent(part: number, whole: number): number {
  return Math.round((PERCENT * part) / whole);
}

function hasClock(game: PlayedGame): game is TimedGame {
  return game.initialSeconds !== null && game.clockSecondsByPly !== null;
}

function isLostOnTime(game: PlayedGame): boolean {
  return game.outcome === 'lost' && game.ending === 'timeout';
}

function listReaderMoves(game: TimedGame): TimedMove[] {
  const readerParity = Number(game.readerSide === 'black');
  let secondsBefore = game.initialSeconds;
  return game.clockSecondsByPly
    .filter((_seconds, index) => index % PLIES_PER_MOVE === readerParity)
    .map((secondsAfter) => {
      const secondsSpent = secondsBefore - secondsAfter + (game.incrementSeconds ?? 0);
      const move = { secondsBefore, secondsSpent, secondsAfter };
      secondsBefore = secondsAfter;
      return move;
    });
}

function findReaderMove(game: TimedGame, ply: number): TimedMove | null {
  const moveIndex = Math.floor((ply - Number(game.readerSide === 'black')) / PLIES_PER_MOVE);
  return listReaderMoves(game)[moveIndex] ?? null;
}

function hasNoDecisiveBlunder(analysis: GameAnalysis): boolean {
  return analysis.blunders.every((blunder) => blunder.winningPercentAfter >= LOST_WINNING_PERCENT);
}

function readTimeoutsInGoodPositions(
  games: readonly PlayedGame[],
  analysisByGameId: ReadonlyMap<string, GameAnalysis>,
): ClockSignal | null {
  const analysedTimeouts = games
    .filter(isLostOnTime)
    .map((game) => analysisByGameId.get(game.id))
    .filter((analysis) => analysis !== undefined);
  const figure = analysedTimeouts.filter(hasNoDecisiveBlunder).length;
  if (figure < FEWEST_TIMEOUTS_IN_A_GOOD_POSITION) return null;
  return { kind: 'timeouts-in-good-positions', figure, total: analysedTimeouts.length };
}

function readManyTimeouts(games: readonly PlayedGame[]): ClockSignal | null {
  const figure = games.filter(isLostOnTime).length;
  const isTelling =
    games.length >= FEWEST_GAMES_FOR_TIMEOUTS &&
    computePercent(figure, games.length) >= MANY_TIMEOUTS_PERCENT;
  return isTelling ? { kind: 'many-timeouts', figure, total: games.length } : null;
}

function readHastyBlunders(
  games: readonly TimedGame[],
  analysisByGameId: ReadonlyMap<string, GameAnalysis>,
): ClockSignal | null {
  const blunderMoves = games.flatMap(
    (game) =>
      analysisByGameId
        .get(game.id)
        ?.blunders.filter(({ kind }) => kind === 'blunder')
        .map((blunder) => findReaderMove(game, blunder.ply))
        .filter((move) => move !== null)
        .map((move) => ({ ...move, initialSeconds: game.initialSeconds })) ?? [],
  );
  const hastyCount = blunderMoves.filter(
    (move) =>
      move.secondsSpent <= HASTY_SECONDS &&
      move.secondsBefore >= move.initialSeconds * MUCH_TIME_LEFT_SHARE,
  ).length;
  const figure = computePercent(hastyCount, blunderMoves.length);
  const isTelling =
    blunderMoves.length >= FEWEST_TIMED_BLUNDERS && figure >= HASTY_BLUNDERS_PERCENT;
  return isTelling ? { kind: 'hasty-blunders', figure, total: blunderMoves.length } : null;
}

function readSlowStart(games: readonly TimedGame[]): ClockSignal | null {
  const shares = games
    .map((game) => ({ game, move: listReaderMoves(game)[START_MOVES - 1] }))
    .filter((start): start is { game: TimedGame; move: TimedMove } => start.move !== undefined)
    .map(({ game, move }) => 1 - move.secondsAfter / game.initialSeconds);
  const figure = computePercent(
    shares.reduce((sum, share) => sum + share, 0),
    shares.length,
  );
  const isTelling = shares.length >= FEWEST_GAMES_FOR_THE_START && figure >= SLOW_START_PERCENT;
  return isTelling ? { kind: 'slow-start', figure, total: shares.length } : null;
}

// @FollowsBlueprint core-projection
export function listClockSignals(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): ClockSignal[] {
  const read = listGamesNewestFirst(
    games.filter(hasEnoughMovesToCount).filter((game) => CLOCKED_TIME_CLASSES.has(game.timeClass)),
  ).slice(0, CLOCK_GAMES_READ);
  const timed = read.filter(hasClock);
  const analysisByGameId = new Map(analyses.map((analysis) => [analysis.id, analysis]));
  return [
    readTimeoutsInGoodPositions(read, analysisByGameId),
    readManyTimeouts(read),
    readHastyBlunders(timed, analysisByGameId),
    readSlowStart(timed),
  ].filter((signal) => signal !== null);
}
