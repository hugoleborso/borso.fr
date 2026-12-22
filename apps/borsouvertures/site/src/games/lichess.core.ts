import { z } from 'zod';
import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import type { GameCandidate, LichessPage } from './game-site.types';
import type { GameEnding, GameOutcome, PlayedGame, TimeClass } from './played-game.types';
import { isSamePlayer } from './player-name.core';
import { convertSanMoves } from './san-moves.core';

const STANDARD_VARIANT = 'standard';
const CENTISECONDS_PER_TENTH = 10;
const TENTHS_PER_SECOND = 10;

const TIME_CLASS_BY_SPEED = {
  ultraBullet: 'bullet',
  bullet: 'bullet',
  blitz: 'blitz',
  rapid: 'rapid',
  classical: 'rapid',
  correspondence: 'daily',
} as const satisfies Record<string, TimeClass>;

const ENDING_BY_STATUS: Readonly<Record<string, GameEnding>> = {
  mate: 'checkmate',
  resign: 'resignation',
  outoftime: 'timeout',
};

const UNFINISHED_STATUSES: ReadonlySet<string> = new Set([
  'created',
  'started',
  'aborted',
  'noStart',
]);

const URL_SUFFIX_BY_SIDE = { white: '', black: '/black' } as const;

const lineSchema = z.unknown();
const createdSchema = z.object({ createdAt: z.number() });

const playerSchema = z.object({ user: z.object({ name: z.string() }), rating: z.number() });

const gameSchema = z.object({
  id: z.string().regex(/^[0-9A-Za-z]+$/),
  rated: z.boolean(),
  variant: z.literal(STANDARD_VARIANT),
  speed: z.enum(['ultraBullet', 'bullet', 'blitz', 'rapid', 'classical', 'correspondence']),
  lastMoveAt: z.number(),
  status: z.string(),
  players: z.object({ white: playerSchema, black: playerSchema }),
  winner: z.enum(['white', 'black']).optional(),
  moves: z.string(),
  clocks: z.array(z.number()).optional(),
  clock: z.object({ initial: z.number(), increment: z.number() }).optional(),
});

type LichessGame = z.infer<typeof gameSchema>;

function decideOutcome(winner: LichessGame['winner'], isReaderWhite: boolean): GameOutcome {
  if (winner === undefined) return 'drawn';
  return (winner === 'white') === isReaderWhite ? 'won' : 'lost';
}

function decideEnding(outcome: GameOutcome, status: string): GameEnding {
  return outcome === 'drawn' ? 'draw' : (ENDING_BY_STATUS[status] ?? 'other');
}

function toSeconds(centiseconds: number): number {
  return Math.round(centiseconds / CENTISECONDS_PER_TENTH) / TENTHS_PER_SECOND;
}

function readClocks(clocks: readonly number[] | undefined, plyCount: number): number[] | null {
  if (clocks === undefined || clocks.length < plyCount) return null;
  return clocks.slice(0, plyCount).map((clock) => toSeconds(clock));
}

function buildPlayedGame(game: LichessGame, playerName: string): PlayedGame | null {
  const { white, black } = game.players;
  const isReaderWhite = isSamePlayer(white.user.name, playerName);
  const isReaderBlack = isSamePlayer(black.user.name, playerName);
  if (!isReaderWhite && !isReaderBlack) return null;
  if (UNFINISHED_STATUSES.has(game.status)) return null;
  const movesUci = convertSanMoves(game.moves.split(' '));
  if (movesUci === null) return null;
  const readerSide = isReaderWhite ? 'white' : 'black';
  const [reader, opponent] = isReaderWhite ? [white, black] : [black, white];
  const outcome = decideOutcome(game.winner, isReaderWhite);
  return {
    id: `lichess-${game.id}`,
    site: 'lichess',
    url: `https://lichess.org/${game.id}${URL_SUFFIX_BY_SIDE[readerSide]}`,
    endedAt: new Date(game.lastMoveAt).toISOString(),
    timeClass: TIME_CLASS_BY_SPEED[game.speed],
    isRated: game.rated,
    readerSide,
    readerRating: reader.rating,
    opponentName: opponent.user.name,
    opponentRating: opponent.rating,
    outcome,
    ending: decideEnding(outcome, game.status),
    movesUci,
    initialSeconds: game.clock?.initial ?? null,
    incrementSeconds: game.clock?.increment ?? null,
    clockSecondsByPly: readClocks(game.clocks, movesUci.length),
  };
}

function buildCandidate(value: unknown, playerName: string): GameCandidate {
  return () => {
    const game = gameSchema.safeParse(value);
    return game.success ? buildPlayedGame(game.data, playerName) : null;
  };
}

// @FollowsBlueprint core-parse-untrusted
export function parseLichessPage(body: string, playerName: string): LichessPage | null {
  const values = body
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => parseStoredRecord(line, lineSchema));
  const created = values.map((value) => createdSchema.safeParse(value));
  const createdAts = created.filter((entry) => entry.success).map((entry) => entry.data.createdAt);
  if (createdAts.length < values.length) return null;
  return { candidates: values.map((value) => buildCandidate(value, playerName)), createdAts };
}
