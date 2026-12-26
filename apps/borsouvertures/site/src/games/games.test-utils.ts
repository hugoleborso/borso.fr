import type { GameAnalysis, GameBlunder, PlayedGame } from './played-game.types';

export const SCHOLAR_MATE_SAN = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'];
export const SCHOLAR_MATE_UCI = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
export const FEN_BEFORE_NF6 = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 3';
export const FEN_BEFORE_QH5 = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3';

export const GRUNFELD_EXCHANGE_UCI = 'd2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5'.split(' ');
export const BOOK_BLUNDER = {
  kind: 'blunder',
  ply: 5,
  fen: 'rnbqkb1r/pppppp1p/5np1/8/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3',
  playedUci: 'd7d5',
  bestUci: 'f8g7',
  acceptedUci: ['f8g7'],
  winningPercentBefore: 50,
  winningPercentAfter: 30,
} as const satisfies GameBlunder;

export function buildPlayedGame(change: Partial<PlayedGame> = {}): PlayedGame {
  return {
    id: 'chesscom-live-1001',
    site: 'chesscom',
    url: 'https://www.chess.com/game/live/1001',
    endedAt: '2026-12-10T18:00:00.000Z',
    timeClass: 'blitz',
    isRated: true,
    readerSide: 'black',
    readerRating: 1310,
    opponentName: 'invented-opponent',
    opponentRating: 1290,
    outcome: 'lost',
    ending: 'checkmate',
    movesUci: SCHOLAR_MATE_UCI,
    initialSeconds: 180,
    incrementSeconds: 2,
    clockSecondsByPly: [180, 179.1, 178, 170, 175, 160.5, 174],
    ...change,
  };
}

export function buildBlunder(change: Partial<GameBlunder> = {}): GameBlunder {
  return {
    kind: 'blunder',
    ply: 5,
    fen: FEN_BEFORE_NF6,
    playedUci: 'g8f6',
    bestUci: 'g7g6',
    acceptedUci: ['g7g6', 'd8e7'],
    winningPercentBefore: 47.6,
    winningPercentAfter: 0,
    ...change,
  };
}

export function buildAnalysis(change: Partial<GameAnalysis> = {}): GameAnalysis {
  return {
    id: 'chesscom-live-1001',
    analysedAt: '2026-12-11T08:00:00.000Z',
    blunders: [buildBlunder()],
    ...change,
  };
}
