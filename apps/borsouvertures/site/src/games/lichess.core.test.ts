import { describe, expect, it } from 'vitest';
import { SCHOLAR_MATE_SAN, SCHOLAR_MATE_UCI } from './games.test-utils';
import { parseLichessPage } from './lichess.core';
import type { PlayedGame } from './played-game.types';

const CLOCKS = [18_003, 17_914, 17_800, 17_006, 17_500, 16_050, 17_404, 16_001];

function buildSiteGame(change: Record<string, unknown> = {}) {
  return {
    id: 'inVent01',
    rated: true,
    variant: 'standard',
    speed: 'blitz',
    perf: 'blitz',
    createdAt: 1_796_925_000_000,
    lastMoveAt: 1_796_925_600_000,
    status: 'mate',
    source: 'pool',
    players: {
      white: { user: { name: 'inventedOpponent', id: 'inventedopponent' }, rating: 1500 },
      black: { user: { name: 'InventedReader', id: 'inventedreader' }, rating: 1520 },
    },
    winner: 'white',
    moves: SCHOLAR_MATE_SAN.join(' '),
    clocks: CLOCKS,
    clock: { initial: 180, increment: 2, totalTime: 260 },
    ...change,
  };
}

function readPage(...games: unknown[]) {
  return parseLichessPage(
    games.map((game) => `${JSON.stringify(game)}\n`).join(''),
    'inventedreader',
  );
}

function readGame(change: Record<string, unknown> = {}): PlayedGame | null | undefined {
  return readPage(buildSiteGame(change))?.candidates[0]?.();
}

const READ_GAME: PlayedGame = {
  id: 'lichess-inVent01',
  site: 'lichess',
  url: 'https://lichess.org/inVent01/black',
  endedAt: '2026-12-10T18:00:00.000Z',
  timeClass: 'blitz',
  isRated: true,
  readerSide: 'black',
  readerRating: 1520,
  opponentName: 'inventedOpponent',
  opponentRating: 1500,
  outcome: 'lost',
  ending: 'checkmate',
  movesUci: SCHOLAR_MATE_UCI,
  initialSeconds: 180,
  incrementSeconds: 2,
  clockSecondsByPly: [180, 179.1, 178, 170.1, 175, 160.5, 174],
};

// @FollowsBlueprint test-pure-unit
describe('parseLichessPage', () => {
  it('reads a game from the side of the player', () => {
    expect(readGame()).toEqual(READ_GAME);
  });

  it('reads the other side when the player had White', () => {
    const page = parseLichessPage(JSON.stringify(buildSiteGame()), 'InventedOpponent');
    expect(page?.candidates[0]?.()).toEqual({
      ...READ_GAME,
      url: 'https://lichess.org/inVent01',
      readerSide: 'white',
      readerRating: 1500,
      opponentName: 'InventedReader',
      opponentRating: 1520,
      outcome: 'won',
    });
  });

  it('hands back when each game was created, the variants included', () => {
    const page = readPage(
      buildSiteGame({ createdAt: 9 }),
      buildSiteGame({ createdAt: 5, variant: 'atomic' }),
    );
    expect(page?.createdAts).toEqual([9, 5]);
    expect(page?.candidates.map((build) => build()?.id)).toEqual(['lichess-inVent01', undefined]);
    expect(parseLichessPage('', 'inventedreader')).toEqual({ candidates: [], createdAts: [] });
  });

  it.each([
    ['ultraBullet', 'bullet'],
    ['bullet', 'bullet'],
    ['blitz', 'blitz'],
    ['rapid', 'rapid'],
    ['classical', 'rapid'],
    ['correspondence', 'daily'],
  ])('files a %s game under %s', (speed, timeClass) => {
    expect(readGame({ speed })?.timeClass).toBe(timeClass);
  });

  it.each([
    ['resign', 'black', 'won', 'resignation'],
    ['outoftime', 'white', 'lost', 'timeout'],
    ['timeout', 'white', 'lost', 'other'],
    ['outoftime', undefined, 'drawn', 'draw'],
    ['stalemate', undefined, 'drawn', 'draw'],
  ])('reads %s won by %s as %s by %s', (status, winner, outcome, ending) => {
    const game = readGame({ status, winner });
    expect([game?.outcome, game?.ending]).toEqual([outcome, ending]);
  });

  it('keeps no clock when the site sent none, or fewer than the moves', () => {
    expect(readGame({ clocks: undefined, clock: undefined })).toMatchObject({
      initialSeconds: null,
      incrementSeconds: null,
      clockSecondsByPly: null,
    });
    expect(readGame({ clocks: CLOCKS.slice(0, 6) })?.clockSecondsByPly).toBeNull();
    expect(readGame({ clocks: CLOCKS.slice(0, 7) })?.clockSecondsByPly).toHaveLength(7);
  });

  it.each([
    ['was aborted', { status: 'aborted' }],
    ['never started', { status: 'noStart' }],
    ['was only created', { status: 'created' }],
    ['is still played', { status: 'started' }],
    ['has no move', { moves: '' }],
    ['holds an illegal move', { moves: 'e4 e4' }],
    ['was played against the computer', { players: { white: { aiLevel: 3 }, black: {} } }],
    ['has an odd id', { id: '../x' }],
    ['has an id with a tail', { id: 'x/y' }],
  ])('drops a game that %s', (_label, change) => {
    expect(readGame(change)).toBeNull();
  });

  it('drops a game of two other players', () => {
    const page = parseLichessPage(JSON.stringify(buildSiteGame()), 'somebody');
    expect(page?.candidates[0]?.()).toBeNull();
  });

  it('answers null when a line is not a game', () => {
    expect(parseLichessPage('<html>', 'inventedreader')).toBeNull();
    expect(readPage(buildSiteGame(), { message: 'none' })).toBeNull();
  });
});
