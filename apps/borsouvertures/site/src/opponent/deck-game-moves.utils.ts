import { selectLastMoveSquares } from '@/explorer/explorer.core';

export type MoveSource = 'book' | 'stockfish';

export interface OpponentMoveRecord {
  notation: string;
  source: MoveSource;
}

export interface DeckGameMove {
  uci: string;
  opponentMove: OpponentMoveRecord | null;
  missedBookMove: string | null;
}

export interface MoveDescription {
  lastOpponentMove: OpponentMoveRecord | null;
  missedBookMove: string | null;
  lastMoveSquares: readonly string[];
  isTakeBackPossible: boolean;
}

// @FollowsBlueprint utils-pure-module
export function listMovesUci(moves: readonly DeckGameMove[]): string[] {
  return moves.map(({ uci }) => uci);
}

export function findLastReaderMoveIndex(moves: readonly DeckGameMove[]): number {
  return moves.map(({ opponentMove }) => opponentMove === null).lastIndexOf(true);
}

export function hasStockfishPlayed(moves: readonly DeckGameMove[]): boolean {
  return moves.some(({ opponentMove }) => opponentMove?.source === 'stockfish');
}

export function describeMoves(moves: readonly DeckGameMove[]): MoveDescription {
  return {
    lastOpponentMove:
      [...moves].reverse().find((move) => move.opponentMove !== null)?.opponentMove ?? null,
    missedBookMove:
      [...moves].reverse().find((move) => move.missedBookMove !== null)?.missedBookMove ?? null,
    lastMoveSquares: selectLastMoveSquares(listMovesUci(moves)),
    isTakeBackPossible: findLastReaderMoveIndex(moves) !== -1,
  };
}
