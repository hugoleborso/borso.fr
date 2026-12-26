import { describe, expect, it } from 'vitest';
import {
  describeLine,
  listLineMoves,
  playLineMove,
  selectFenAfterMove,
} from './training-line.utils';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
const QUEEN_FEN = '7k/8/6K1/8/8/8/8/Q7 w - - 0 1';
const PROMOTION = '8/P6k/8/8/8/8/8/K7 w - - 0 1';

// @FollowsBlueprint test-pure-unit
describe('playLineMove', () => {
  it('plays a legal move', () => {
    expect(playLineMove(START, 'e2e4')).toEqual({
      fenAfter: AFTER_E4,
      san: 'e4',
      isCheckmate: false,
    });
    expect(playLineMove(PROMOTION, 'a7a8n')?.san).toBe('a8=N');
  });

  it('knows a checkmate from a check', () => {
    expect(playLineMove(QUEEN_FEN, 'a1a8')?.isCheckmate).toBe(true);
    expect(playLineMove(QUEEN_FEN, 'a1h1')).toMatchObject({ san: 'Qh1+', isCheckmate: false });
  });

  it('answers nothing for an illegal move or a position that is not one', () => {
    expect(playLineMove(START, 'e2e5')).toBeNull();
    expect(playLineMove('8/8/8/8/8/8/8/8 w - - 0 1', 'e2e4')).toBeNull();
  });
});

describe('selectFenAfterMove', () => {
  it('follows the move, and stays without one', () => {
    expect(selectFenAfterMove(START, 'e2e4')).toBe(AFTER_E4);
    expect(selectFenAfterMove(START, null)).toBe(START);
    expect(selectFenAfterMove(START, 'e2e5')).toBe(START);
  });
});

describe('listLineMoves', () => {
  it('gives the position after each move', () => {
    expect(listLineMoves(START, ['e2e4', 'e2e4'])).toEqual([
      { san: 'e4', fenAfter: AFTER_E4 },
      { san: 'e2e4', fenAfter: AFTER_E4 },
    ]);
  });
});

describe('describeLine', () => {
  it('writes the moves, and keeps an illegal one as it is', () => {
    expect(describeLine(START, ['e2e4', 'e7e5', 'g1f3'])).toBe('e4 e5 Nf3');
    expect(describeLine(START, ['e2e4', 'e2e4', 'e7e5'])).toBe('e4 e2e4 e5');
  });
});
