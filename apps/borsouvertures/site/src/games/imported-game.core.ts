import { z } from 'zod';
import type { GameSite, PlayedGame } from './played-game.types';
import { isSamePlayer } from './player-name.core';

const LIST_SEPARATOR = ' ';
const MOVES_PATTERN = /^[a-h][1-8][a-h][1-8][bnqr]?(?: [a-h][1-8][a-h][1-8][bnqr]?)*$/;
const CLOCKS_PATTERN = /^\d+(?:\.\d+)?(?: \d+(?:\.\d+)?)*$/;

const storedGameSchema = z.object({
  id: z.string(),
  playerName: z.string(),
  gameId: z.string(),
  site: z.enum(['chesscom', 'lichess']),
  url: z.string().startsWith('https://'),
  endedAt: z.iso.datetime(),
  timeClass: z.enum(['bullet', 'blitz', 'rapid', 'daily']),
  isRated: z.boolean(),
  readerSide: z.enum(['white', 'black']),
  readerRating: z.number(),
  opponentName: z.string(),
  opponentRating: z.number(),
  outcome: z.enum(['won', 'lost', 'drawn']),
  ending: z.enum(['checkmate', 'resignation', 'timeout', 'draw', 'other']),
  moves: z.string().regex(MOVES_PATTERN),
  initialSeconds: z.number().nullable(),
  incrementSeconds: z.number().nullable(),
  clocks: z.string().regex(CLOCKS_PATTERN).nullable(),
});

export type StoredGame = z.infer<typeof storedGameSchema>;

export interface ImportedGame {
  id: string;
  playerName: string;
  game: PlayedGame;
}

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function listValidStoredGames(values: readonly unknown[]): StoredGame[] {
  return values
    .map((value) => storedGameSchema.safeParse(value))
    .filter((row) => row.success)
    .map((row) => row.data);
}

export function buildImportedGame(playerName: string, game: PlayedGame): ImportedGame {
  const owner = playerName.toLowerCase();
  return { id: `${owner}/${game.id}`, playerName: owner, game };
}

export function toStoredGame({ id, playerName, game }: ImportedGame): StoredGame {
  const { id: gameId, movesUci, clockSecondsByPly, ...facts } = game;
  return {
    ...facts,
    id,
    playerName,
    gameId,
    moves: movesUci.join(LIST_SEPARATOR),
    clocks: clockSecondsByPly?.join(LIST_SEPARATOR) ?? null,
  };
}

export function toImportedGame(row: StoredGame): ImportedGame {
  const { id, playerName, gameId, moves, clocks, ...facts } = row;
  return {
    id,
    playerName,
    game: {
      ...facts,
      id: gameId,
      movesUci: moves.split(LIST_SEPARATOR),
      clockSecondsByPly: clocks?.split(LIST_SEPARATOR).map(Number) ?? null,
    },
  };
}

function compareNewestFirst(left: PlayedGame, right: PlayedGame): number {
  if (left.endedAt === right.endedAt) return left.id < right.id ? -1 : 1;
  return left.endedAt < right.endedAt ? 1 : -1;
}

export function selectPlayedGames(
  importedGames: readonly ImportedGame[],
  playerNames: Readonly<Record<GameSite, string>>,
): PlayedGame[] {
  return importedGames
    .filter(({ playerName, game }) => isSamePlayer(playerName, playerNames[game.site]))
    .map(({ game }) => game)
    .toSorted(compareNewestFirst);
}

export function countGamesOfPlayer(
  importedGames: readonly ImportedGame[],
  site: GameSite,
  playerName: string,
): number {
  return importedGames.filter(
    (imported) => imported.game.site === site && isSamePlayer(imported.playerName, playerName),
  ).length;
}
