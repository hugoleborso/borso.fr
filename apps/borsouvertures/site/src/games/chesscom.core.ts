import { z } from 'zod';
import type { GameCandidate } from './game-site.types';
import type { GameEnding, GameOutcome, PlayedGame } from './played-game.types';
import { isSamePlayer } from './player-name.core';
import { convertSanMoves } from './san-moves.core';

const STANDARD_RULES = 'chess';
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const MONTH_PATTERN = /\/games\/(\d{4}\/\d{2})$/;
const GAME_URL_PATTERN = /^https:\/\/www\.chess\.com\/game\/(live|daily)\/(\d+)$/;
const LIVE_TIME_CONTROL_PATTERN = /^(\d+)(?:\+(\d+))?$/;
const CUSTOM_START_PATTERN = /^\[FEN /m;
const HEADER_LINE_PATTERN = /^\[.*\]$/gm;
const COMMENT_PATTERN = /\{[^}]*\}/g;
const CLOCK_PATTERN = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g;
const MOVE_NUMBER_PATTERN = /^\d+\.+$/;
const RESULT_MARKS: ReadonlySet<string> = new Set(['1-0', '0-1', '1/2-1/2', '*']);

const ENDING_BY_LOSING_RESULT: Readonly<Record<string, GameEnding>> = {
  checkmated: 'checkmate',
  resigned: 'resignation',
  timeout: 'timeout',
};

const playerSchema = z.object({
  rating: z.number(),
  result: z.string(),
  username: z.string(),
});

const gameSchema = z.object({
  url: z.string().regex(GAME_URL_PATTERN),
  pgn: z.string(),
  time_control: z.string(),
  end_time: z.number(),
  rated: z.boolean(),
  time_class: z.enum(['bullet', 'blitz', 'rapid', 'daily']),
  rules: z.literal(STANDARD_RULES),
  white: playerSchema,
  black: playerSchema,
});

const ruledSchema = z.object({ rules: z.string() });
const archivesSchema = z.object({ archives: z.array(z.string()) });
const monthSchema = z.object({ games: z.array(z.unknown()) });

type ChesscomGame = z.infer<typeof gameSchema>;

function decideOutcome(readerResult: string, opponentResult: string): GameOutcome {
  if (readerResult === 'win') return 'won';
  return opponentResult === 'win' ? 'lost' : 'drawn';
}

const LOSING_RESULT_BY_OUTCOME = {
  won: (_readerResult, opponentResult) => opponentResult,
  lost: (readerResult) => readerResult,
} as const satisfies Record<
  Exclude<GameOutcome, 'drawn'>,
  (readerResult: string, opponentResult: string) => string
>;

function decideEnding(
  outcome: GameOutcome,
  readerResult: string,
  opponentResult: string,
): GameEnding {
  if (outcome === 'drawn') return 'draw';
  const losingResult = LOSING_RESULT_BY_OUTCOME[outcome](readerResult, opponentResult);
  return ENDING_BY_LOSING_RESULT[losingResult] ?? 'other';
}

function readLiveClock(timeControl: string): { initial: number; increment: number } | null {
  const match = LIVE_TIME_CONTROL_PATTERN.exec(timeControl);
  if (match === null) return null;
  return { initial: Number(match[1]), increment: Number(match[2] ?? 0) };
}

export function readPgnMoves(pgn: string): string[] {
  return pgn
    .replaceAll(HEADER_LINE_PATTERN, ' ')
    .replaceAll(COMMENT_PATTERN, ' ')
    .split(/\s+/)
    .filter(
      (token) => token !== '' && !MOVE_NUMBER_PATTERN.test(token) && !RESULT_MARKS.has(token),
    );
}

export function readPgnClocks(pgn: string): number[] {
  return [...pgn.matchAll(CLOCK_PATTERN)].map(
    ([, hours, minutes, seconds]) =>
      Number(hours) * SECONDS_PER_HOUR + Number(minutes) * SECONDS_PER_MINUTE + Number(seconds),
  );
}

function buildGameId(url: string): string {
  return url.replace(GAME_URL_PATTERN, 'chesscom-$1-$2');
}

function buildPlayedGame(game: ChesscomGame, playerName: string): PlayedGame | null {
  const isReaderWhite = isSamePlayer(game.white.username, playerName);
  const isReaderBlack = isSamePlayer(game.black.username, playerName);
  if (!isReaderWhite && !isReaderBlack) return null;
  if (CUSTOM_START_PATTERN.test(game.pgn)) return null;
  const movesUci = convertSanMoves(readPgnMoves(game.pgn));
  if (movesUci === null || movesUci.length === 0) return null;
  const [reader, opponent] = isReaderWhite ? [game.white, game.black] : [game.black, game.white];
  const outcome = decideOutcome(reader.result, opponent.result);
  const liveClock = readLiveClock(game.time_control);
  const clocks = readPgnClocks(game.pgn);
  const hasEveryClock = liveClock !== null && clocks.length === movesUci.length;
  return {
    id: buildGameId(game.url),
    site: 'chesscom',
    url: game.url,
    endedAt: new Date(game.end_time * MILLISECONDS_PER_SECOND).toISOString(),
    timeClass: game.time_class,
    isRated: game.rated,
    readerSide: isReaderWhite ? 'white' : 'black',
    readerRating: reader.rating,
    opponentName: opponent.username,
    opponentRating: opponent.rating,
    outcome,
    ending: decideEnding(outcome, reader.result, opponent.result),
    movesUci,
    initialSeconds: liveClock?.initial ?? null,
    incrementSeconds: liveClock?.increment ?? null,
    clockSecondsByPly: hasEveryClock ? clocks : null,
  };
}

function isStandardGame(value: unknown): boolean {
  const ruled = ruledSchema.safeParse(value);
  return !ruled.success || ruled.data.rules === STANDARD_RULES;
}

export function parseChesscomMonths(payload: unknown): string[] | null {
  const archives = archivesSchema.safeParse(payload);
  if (!archives.success) return null;
  return archives.data.archives
    .map((url) => MONTH_PATTERN.exec(url)?.[1])
    .filter((month) => month !== undefined)
    .toSorted()
    .toReversed();
}

// @FollowsBlueprint core-parse-untrusted
export function parseChesscomMonthGames(
  payload: unknown,
  playerName: string,
): GameCandidate[] | null {
  const month = monthSchema.safeParse(payload);
  if (!month.success) return null;
  const standardGames = month.data.games.filter((game) => isStandardGame(game));
  const readableGames = standardGames
    .map((game) => gameSchema.safeParse(game))
    .filter((game) => game.success)
    .map((game) => game.data);
  if (standardGames.length > 0 && readableGames.length === 0) return null;
  return readableGames.map((game) => () => buildPlayedGame(game, playerName));
}
