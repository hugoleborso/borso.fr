import type { PlayedGame } from '@/games/played-game.types';

// @FollowsBlueprint test-fixtures-object-mother
export function buildPlayedGame(id: string, overrides: Partial<PlayedGame> = {}): PlayedGame {
  return {
    id,
    site: 'chesscom',
    url: `https://www.chess.com/game/live/${id}`,
    endedAt: '2026-03-01T10:00:00.000Z',
    timeClass: 'rapid',
    isRated: true,
    readerSide: 'white',
    readerRating: 1300,
    opponentName: 'opponent',
    opponentRating: 1300,
    outcome: 'won',
    ending: 'checkmate',
    movesUci: ['e2e4', 'e7e5'],
    initialSeconds: 600,
    incrementSeconds: 0,
    clockSecondsByPly: null,
    ...overrides,
  };
}

export function buildPlayedGames(
  count: number,
  prefix: string,
  overrides: Partial<PlayedGame> = {},
): PlayedGame[] {
  return Array.from({ length: count }, (_unused, index) =>
    buildPlayedGame(`${prefix}${index}`, overrides),
  );
}
