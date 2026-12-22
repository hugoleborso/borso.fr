import { describe, expect, it } from 'vitest';
import {
  formatPieceSlides,
  listPieceSlides,
  listShownSlides,
  type PieceSlide,
  selectSlideShift,
} from './board-slides.utils';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_KNIGHT = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1';
const CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const CASTLED = 'r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1';
const CASTLED_LONG = 'r3k2r/8/8/8/8/8/8/2KR3R b kq - 1 1';

function slide(
  fromSquare: string,
  toSquare: string,
  takenPiece: PieceSlide['takenPiece'] = null,
): PieceSlide {
  return { fromSquare, toSquare, takenPiece };
}

// @FollowsBlueprint test-pure-unit
describe('the pieces that slide between two positions', () => {
  it('slides nothing on the first position or on the same one', () => {
    expect(listPieceSlides(null, START)).toEqual([]);
    expect(listPieceSlides(START, START)).toEqual([]);
  });

  it('slides the piece that moved, forward and back', () => {
    expect(listPieceSlides(START, AFTER_KNIGHT)).toEqual([slide('g1', 'f3')]);
    expect(listPieceSlides(AFTER_KNIGHT, START)).toEqual([slide('f3', 'g1')]);
  });

  it('names the piece a capture takes', () => {
    expect(
      listPieceSlides('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', '4k3/8/8/3P4/8/8/8/4K3 b - - 0 1'),
    ).toEqual([slide('e4', 'd5', 'bP')]);
  });

  it('slides the king and the rook when castling', () => {
    expect(listPieceSlides(CASTLES, CASTLED)).toHaveLength(2);
    expect(listPieceSlides(CASTLES, CASTLED)).toEqual(
      expect.arrayContaining([slide('e1', 'g1'), slide('h1', 'f1')]),
    );
    expect(listPieceSlides(CASTLES, CASTLED_LONG)).toEqual(
      expect.arrayContaining([slide('e1', 'c1'), slide('a1', 'd1')]),
    );
  });

  it('slides a pawn that becomes a queen, and brings it back', () => {
    const before = 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1';
    const after = 'Q3k3/8/8/8/8/8/8/4K3 b - - 0 1';
    expect(listPieceSlides(before, after)).toEqual([slide('b7', 'a8', 'bR')]);
  });

  it('takes no pawn for a queen it could not become', () => {
    const queenOnA8 = 'Q3k3/8/8/8/8/8/8/4K3 b - - 0 1';
    expect(listPieceSlides('4k3/2P5/8/8/8/8/8/4K3 w - - 0 1', queenOnA8)).toEqual([]);
    const queenOnA7 = '4k3/Q7/8/8/8/8/8/4K3 b - - 0 1';
    expect(listPieceSlides('4k3/8/1P6/8/8/8/8/4K3 w - - 0 1', queenOnA7)).toEqual([]);
    const queenOnD8 = '3Qk3/8/8/8/8/8/8/4K3 b - - 0 1';
    expect(listPieceSlides('4k3/1N6/8/8/8/8/8/4K3 w - - 0 1', queenOnD8)).toEqual([]);
  });

  it('slides nothing for a piece that comes from nowhere', () => {
    expect(
      listPieceSlides('4k3/8/8/8/8/8/8/4K3 w - - 0 1', '4k3/8/8/8/8/2N5/8/4K3 w - - 0 1'),
    ).toEqual([]);
  });

  it('brings a piece from the nearest square one like it left', () => {
    const before = 'R3k3/8/8/8/8/8/8/4K2R w - - 0 1';
    const after = '4k3/8/8/8/8/6R1/8/1R2K3 w - - 0 1';
    expect(listPieceSlides(before, after)).toEqual([slide('h1', 'g3'), slide('a8', 'b1')]);
  });

  it('gives each piece its own departure', () => {
    expect(
      listPieceSlides('4k3/8/8/8/8/8/P6P/4K3 w - - 0 1', '4k3/8/8/8/8/P6P/8/4K3 w - - 0 1'),
    ).toEqual([slide('a2', 'a3'), slide('h2', 'h3')]);
  });

  it('shows another board at once instead of flying every piece', () => {
    expect(
      listPieceSlides('4k3/8/8/8/8/8/PPPP4/4K3 w - - 0 1', '4k3/8/8/8/8/PPPP4/8/4K3 w - - 0 1'),
    ).toHaveLength(4);
    expect(
      listPieceSlides('4k3/8/8/8/8/8/PPPPP3/4K3 w - - 0 1', '4k3/8/8/8/8/PPPPP3/8/4K3 w - - 0 1'),
    ).toEqual([]);
  });
});

describe('the slides a board shows', () => {
  it('leaves a piece the reader dropped where it is', () => {
    expect(listShownSlides(START, AFTER_KNIGHT, { fen: START, square: 'f3' })).toEqual([]);
    expect(listShownSlides(START, AFTER_KNIGHT, null)).toEqual([slide('g1', 'f3')]);
  });

  it('still slides the rook when the king was dropped', () => {
    expect(listShownSlides(CASTLES, CASTLED, { fen: CASTLES, square: 'g1' })).toEqual([
      slide('h1', 'f1'),
    ]);
  });

  it('forgets a drop of an earlier position', () => {
    expect(listShownSlides(START, AFTER_KNIGHT, { fen: CASTLES, square: 'f3' })).toEqual([
      slide('g1', 'f3'),
    ]);
  });

  it('tells a piece where it slides from, in its own size', () => {
    const names = formatPieceSlides([slide('e1', 'g1'), slide('h1', 'f1')]);
    expect(names).toBe('e1g1 h1f1');
    expect(selectSlideShift(names, 'g1', 'white')).toEqual({ x: -200, y: 0 });
    expect(selectSlideShift(names, 'f1', 'black')).toEqual({ x: -200, y: 0 });
    expect(selectSlideShift('g1f3', 'f3', 'white')).toEqual({ x: 100, y: 200 });
    expect(selectSlideShift(names, 'e1', 'white')).toBeNull();
    expect(selectSlideShift('', 'e1', 'white')).toBeNull();
  });
});
