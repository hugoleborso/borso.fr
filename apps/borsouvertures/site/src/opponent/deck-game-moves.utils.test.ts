import { describe, expect, it } from 'vitest';
import {
  type DeckGameMove,
  describeMoves,
  findLastReaderMoveIndex,
  hasStockfishPlayed,
  listMovesUci,
} from './deck-game-moves.utils';

const bookMove: DeckGameMove = {
  uci: 'd2d4',
  opponentMove: { notation: '1. d4', source: 'book' },
  missedBookMove: null,
};
const missingMove: DeckGameMove = {
  uci: 'g8f6',
  opponentMove: null,
  missedBookMove: '1... d5',
};
const stockfishMove: DeckGameMove = {
  uci: 'c2c4',
  opponentMove: { notation: '2. c4', source: 'stockfish' },
  missedBookMove: null,
};
const laterMove: DeckGameMove = { uci: 'e7e6', opponentMove: null, missedBookMove: null };
const game = [bookMove, missingMove, stockfishMove, laterMove];

// @FollowsBlueprint test-pure-unit
describe('the moves of a deck game', () => {
  it('describes a game from its moves alone', () => {
    expect(describeMoves([])).toEqual({
      lastOpponentMove: null,
      missedBookMove: null,
      lastMoveSquares: [],
      isTakeBackPossible: false,
    });
    expect(describeMoves([bookMove])).toEqual({
      lastOpponentMove: bookMove.opponentMove,
      missedBookMove: null,
      lastMoveSquares: ['d2', 'd4'],
      isTakeBackPossible: false,
    });
    expect(describeMoves(game)).toEqual({
      lastOpponentMove: stockfishMove.opponentMove,
      missedBookMove: '1... d5',
      lastMoveSquares: ['e7', 'e6'],
      isTakeBackPossible: true,
    });
  });

  it('tells the last book move he missed, not an earlier one', () => {
    const missingAgain: DeckGameMove = { ...laterMove, missedBookMove: '2... e6' };
    expect(describeMoves([...game, missingAgain, bookMove]).missedBookMove).toBe('2... e6');
  });

  it('finds the last move of the reader, and whether Stockfish has played', () => {
    expect(listMovesUci(game)).toEqual(['d2d4', 'g8f6', 'c2c4', 'e7e6']);
    expect(findLastReaderMoveIndex(game)).toBe(3);
    expect(findLastReaderMoveIndex([bookMove])).toBe(-1);
    expect(hasStockfishPlayed([bookMove, missingMove])).toBe(false);
    expect(hasStockfishPlayed(game)).toBe(true);
  });
});
