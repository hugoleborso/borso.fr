import { describe, expect, it } from 'vitest';
import {
  parseChesscomMonthGames,
  parseChesscomMonths,
  readPgnClocks,
  readPgnMoves,
} from './chesscom.core';
import { buildPlayedGame, SCHOLAR_MATE_UCI } from './games.test-utils';
import type { PlayedGame } from './played-game.types';

const PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[White "invented-opponent"]
[Black "Invented-Reader"]
[Result "1-0"]
[TimeControl "180+2"]

1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:59.1]} 2. Bc4 {[%clk 0:02:58]} 2... Nc6 {[%clk 0:02:50]} 3. Qh5 {[%clk 0:02:55]} 3... Nf6 {[%clk 0:02:40.5]} 4. Qxf7# {[%clk 0:02:54]} 1-0
`;

function buildSiteGame(change: Record<string, unknown> = {}) {
  return {
    url: 'https://www.chess.com/game/live/1001',
    pgn: PGN,
    time_control: '180+2',
    end_time: 1_796_925_600,
    rated: true,
    tcn: 'invented',
    uuid: '00000000-0000-11f1-0000-000000000001',
    initial_setup: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fen: 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4',
    time_class: 'blitz',
    rules: 'chess',
    white: {
      rating: 1290,
      result: 'win',
      '@id': 'https://api.chess.com/pub/player/invented-opponent',
      username: 'invented-opponent',
      uuid: '00000000-0000-11f1-0000-000000000002',
    },
    black: {
      rating: 1310,
      result: 'checkmated',
      '@id': 'https://api.chess.com/pub/player/invented-reader',
      username: 'Invented-Reader',
      uuid: '00000000-0000-11f1-0000-000000000003',
    },
    eco: 'https://www.chess.com/openings/Bishops-Opening',
    ...change,
  };
}

function readGames(...games: unknown[]): (PlayedGame | null)[] | undefined {
  return parseChesscomMonthGames({ games }, 'invented-reader')?.map((build) => build());
}

function readGame(change: Record<string, unknown> = {}): PlayedGame | null | undefined {
  return readGames(buildSiteGame(change))?.[0];
}

function readResult(readerResult: string, opponentResult: string) {
  const game = readGame({
    white: { rating: 1290, result: opponentResult, username: 'invented-opponent' },
    black: { rating: 1310, result: readerResult, username: 'Invented-Reader' },
  });
  return [game?.outcome, game?.ending];
}

// @FollowsBlueprint test-pure-unit
describe('parseChesscomMonthGames', () => {
  it('reads a game from the side of the player, whatever the case of his name', () => {
    expect(readGame()).toEqual(buildPlayedGame());
  });

  it('reads the other side when the player had White', () => {
    const games = parseChesscomMonthGames({ games: [buildSiteGame()] }, 'Invented-Opponent');
    expect(games?.[0]?.()).toEqual(
      buildPlayedGame({
        readerSide: 'white',
        readerRating: 1290,
        opponentName: 'Invented-Reader',
        opponentRating: 1310,
        outcome: 'won',
      }),
    );
  });

  it.each([
    ['checkmated', 'win', 'lost', 'checkmate'],
    ['resigned', 'win', 'lost', 'resignation'],
    ['timeout', 'win', 'lost', 'timeout'],
    ['abandoned', 'win', 'lost', 'other'],
    ['win', 'checkmated', 'won', 'checkmate'],
    ['win', 'resigned', 'won', 'resignation'],
    ['win', 'timeout', 'won', 'timeout'],
    ['agreed', 'agreed', 'drawn', 'draw'],
    ['timeout', 'timevsinsufficient', 'drawn', 'draw'],
    ['50move', '50move', 'drawn', 'draw'],
  ])('reads %s against %s as %s by %s', (readerResult, opponentResult, outcome, ending) => {
    expect(readResult(readerResult, opponentResult)).toEqual([outcome, ending]);
  });

  it('reads a base time without an increment', () => {
    expect(readGame({ time_control: '600' })).toMatchObject({
      initialSeconds: 600,
      incrementSeconds: 0,
    });
    expect(readGame({ time_control: '1800+30' })).toMatchObject({
      initialSeconds: 1800,
      incrementSeconds: 30,
    });
  });

  it('keeps a daily game without any clock', () => {
    const game = readGame({
      url: 'https://www.chess.com/game/daily/77',
      time_control: '1/86400',
      time_class: 'daily',
      rated: false,
    });
    expect(game).toMatchObject({
      id: 'chesscom-daily-77',
      url: 'https://www.chess.com/game/daily/77',
      timeClass: 'daily',
      isRated: false,
      initialSeconds: null,
      incrementSeconds: null,
      clockSecondsByPly: null,
    });
  });

  it('keeps no clock when one move lacks it', () => {
    const game = readGame({ pgn: PGN.replace(' {[%clk 0:02:54]}', '') });
    expect(game).toMatchObject({ movesUci: SCHOLAR_MATE_UCI, clockSecondsByPly: null });
  });

  it('drops a game with no move, an illegal move, another start or other players', () => {
    expect(readGame({ pgn: '[Event "Live Chess"]\n\n0-1\n' })).toBeNull();
    expect(readGame({ pgn: '1. e4 e4 *' })).toBeNull();
    expect(
      readGame({ pgn: `[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. Kd1 *` }),
    ).toBeNull();
    expect(readGame({ pgn: `[FEN "4k3/4p3/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 e5 *` })).toBeNull();
    expect(
      parseChesscomMonthGames({ games: [buildSiteGame()] }, 'somebody-else')?.map((build) =>
        build(),
      ),
    ).toEqual([null]);
  });

  it('keeps a game whose opponent is called FEN', () => {
    expect(readGame({ pgn: PGN.replace('invented-opponent', 'x [FEN y') })?.id).toBe(
      'chesscom-live-1001',
    );
  });

  it('leaves the variants out, and skips a game it cannot read beside one it can', () => {
    expect(
      readGames(
        buildSiteGame({ rules: 'chess960' }),
        { rules: 'chess' },
        'nothing',
        buildSiteGame(),
      )?.map((game) => game?.id),
    ).toEqual(['chesscom-live-1001']);
    expect(readGames(buildSiteGame({ rules: 'bughouse' }))).toEqual([]);
    expect(readGames()).toEqual([]);
  });

  it('answers null when the shape changed', () => {
    expect(parseChesscomMonthGames({ games: [{ rules: 'chess' }] }, 'invented-reader')).toBeNull();
    expect(readGames('nothing')).toBeUndefined();
    expect(readGames(buildSiteGame({ url: 'https://elsewhere.example/1' }))).toBeUndefined();
    const url = 'https://www.chess.com/game/live/1001';
    expect(readGames(buildSiteGame({ url: `${url}/more` }))).toBeUndefined();
    expect(readGames(buildSiteGame({ url: `see ${url}` }))).toBeUndefined();
    expect(parseChesscomMonthGames({ message: 'none' }, 'invented-reader')).toBeNull();
    expect(parseChesscomMonthGames(null, 'invented-reader')).toBeNull();
  });
});

describe('parseChesscomMonths', () => {
  it('lists the months newest first', () => {
    const root = 'https://api.chess.com/pub/player/invented-reader/games';
    expect(
      parseChesscomMonths({
        archives: [`${root}/2025/11`, `${root}/2026/02`, `${root}/2025/12`, `${root}/odd`],
      }),
    ).toEqual(['2026/02', '2025/12', '2025/11']);
    expect(parseChesscomMonths({ archives: [`${root}/2025/11/pgn`] })).toEqual([]);
  });

  it('answers null for another shape', () => {
    expect(parseChesscomMonths({ games: [] })).toBeNull();
    expect(parseChesscomMonths(null)).toBeNull();
  });
});

describe('the PGN of a game', () => {
  it('gives its moves without the headers, the comments, the numbers and the result', () => {
    expect(
      readPgnMoves('[Event "a"]\n[Round "-"]\n\n12. e4 {odd 1. d4} 12... O-O 13.\nNf3 1/2-1/2'),
    ).toEqual(['e4', 'O-O', 'Nf3']);
    expect(readPgnMoves('1. e4{the best}e5')).toEqual(['e4', 'e5']);
    expect(readPgnMoves('1. d4 0-1')).toEqual(['d4']);
    expect(readPgnMoves('1. d4 1-0')).toEqual(['d4']);
    expect(readPgnMoves('1. d4 *')).toEqual(['d4']);
  });

  it('gives its clocks in seconds', () => {
    expect(readPgnClocks('{[%clk 1:02:03.4]} {[%clk 0:00:09]} {[%clk 10:59:59.9]}')).toEqual([
      3723.4, 9, 39_599.9,
    ]);
    expect(readPgnClocks('1. e4')).toEqual([]);
  });
});
