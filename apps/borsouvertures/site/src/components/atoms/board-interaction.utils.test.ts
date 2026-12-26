import { describe, expect, it } from 'vitest';
import {
  type BoardPointerState,
  buildBoardPointerState,
  followFen,
  isPieceGrabbable,
  isQueuedMoveDue,
  listAimedSquares,
  listPromotionChoices,
  listQueuedSquares,
  listSelectedTargets,
  PROMOTION_PIECES,
  readPieceType,
  selectCurrentPointerState,
  selectDragStartState,
  selectDropStep,
  selectLanding,
  selectPressState,
  selectPromotionStep,
  selectQueuedStep,
  selectRightPressState,
  selectRightReleaseState,
  selectTapStep,
} from './board-interaction.utils';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4_D5 = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const WHITE_PROMOTES = 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1';

function stateAt(fen: string, change: Partial<BoardPointerState> = {}): BoardPointerState {
  return { ...buildBoardPointerState(fen), ...change };
}

// @FollowsBlueprint test-pure-unit
describe('the pointer state of a board', () => {
  it('starts with nothing selected, pending or marked', () => {
    expect(buildBoardPointerState(START)).toEqual({
      fen: START,
      selectedSquare: null,
      pendingPromotion: null,
      queuedMove: null,
      markedSquares: [],
      rightPressSquare: null,
    });
  });

  it('keeps the selection while the position stays, and drops it once the position changes', () => {
    const selected = stateAt(START, { selectedSquare: 'e2', markedSquares: ['d4'] });
    const still = { previousFen: null, fen: START };
    expect(selectCurrentPointerState(selected, still, 'white')).toBe(selected);
    const jumped = { previousFen: null, fen: AFTER_E4_D5 };
    expect(selectCurrentPointerState(selected, jumped, 'white')).toEqual(
      buildBoardPointerState(AFTER_E4_D5),
    );
  });

  it('lists the legal targets of the selected piece only', () => {
    expect(listSelectedTargets(stateAt(START))).toEqual([]);
    expect(listSelectedTargets(stateAt(START, { selectedSquare: 'b1' }))).toEqual([
      { square: 'a3', isCapture: false, isPromotion: false },
      { square: 'c3', isCapture: false, isPromotion: false },
    ]);
  });

  it('remembers the position before the current one', () => {
    const trail = { previousFen: null, fen: START };
    expect(followFen(trail, START)).toBe(trail);
    expect(followFen(trail, AFTER_E4_D5)).toEqual({ previousFen: START, fen: AFTER_E4_D5 });
  });
});

describe('a tap on the board', () => {
  it('selects a piece of the side that may move, and clears the marks', () => {
    const step = selectTapStep(stateAt(START, { markedSquares: ['d4'] }), 'e2', 'white');
    expect(step).toEqual({ state: stateAt(START, { selectedSquare: 'e2' }), move: null });
  });

  it('ignores a piece of the other side and an empty square when nothing is selected', () => {
    const cleared = { state: stateAt(START), move: null };
    expect(selectTapStep(stateAt(START), 'e7', 'white')).toEqual(cleared);
    expect(selectTapStep(stateAt(START), 'e4', 'white')).toEqual(cleared);
    expect(selectTapStep(stateAt(START), 'e2', 'none')).toEqual(cleared);
  });

  it('deselects the piece when it is tapped again', () => {
    const step = selectTapStep(stateAt(START, { selectedSquare: 'e2' }), 'e2', 'white');
    expect(step).toEqual({ state: stateAt(START), move: null });
  });

  it('plays the selected piece to a legal empty square', () => {
    const step = selectTapStep(stateAt(START, { selectedSquare: 'e2' }), 'e4', 'white');
    expect(step).toEqual({ state: stateAt(START), move: { uci: 'e2e4', isCapture: false } });
  });

  it('plays a capture on a piece of the other side', () => {
    const step = selectTapStep(stateAt(AFTER_E4_D5, { selectedSquare: 'e4' }), 'd5', 'white');
    expect(step.move).toEqual({ uci: 'e4d5', isCapture: true });
  });

  it('switches the selection to another piece of the same side', () => {
    const step = selectTapStep(stateAt(START, { selectedSquare: 'e2' }), 'g1', 'white');
    expect(step).toEqual({ state: stateAt(START, { selectedSquare: 'g1' }), move: null });
  });

  it('deselects on a square the selected piece cannot reach', () => {
    const step = selectTapStep(stateAt(START, { selectedSquare: 'e2' }), 'e5', 'white');
    expect(step).toEqual({ state: stateAt(START), move: null });
    expect(selectTapStep(stateAt(START, { selectedSquare: 'e2' }), 'e7', 'white')).toEqual({
      state: stateAt(START),
      move: null,
    });
  });

  it('asks for the promotion piece instead of playing a pawn onto the last rank', () => {
    const step = selectTapStep(stateAt(WHITE_PROMOTES, { selectedSquare: 'b7' }), 'b8', 'white');
    expect(step).toEqual({
      state: stateAt(WHITE_PROMOTES, {
        selectedSquare: 'b7',
        pendingPromotion: { fromSquare: 'b7', toSquare: 'b8' },
      }),
      move: null,
    });
  });
});

describe('a drag on the board', () => {
  it('selects the dragged piece so its targets show, and leaves a press on an empty square alone', () => {
    const marked = stateAt(START, { markedSquares: ['d4'] });
    expect(selectDragStartState(marked, 'g1', 'white')).toEqual(
      stateAt(START, { selectedSquare: 'g1' }),
    );
    expect(selectDragStartState(marked, 'e4', 'white')).toBe(marked);
  });

  it('plays a drop on a legal square', () => {
    expect(selectDropStep(stateAt(START, { selectedSquare: 'g1' }), 'g1', 'f3', 'white')).toEqual({
      state: stateAt(START),
      move: { uci: 'g1f3', isCapture: false },
    });
  });

  it('keeps the piece selected when it is dropped back on its own square', () => {
    expect(selectDropStep(stateAt(START), 'g1', 'g1', 'white')).toEqual({
      state: stateAt(START, { selectedSquare: 'g1' }),
      move: null,
    });
  });

  it('returns the piece on an illegal square or off the board', () => {
    const cleared = { state: stateAt(START), move: null };
    expect(selectDropStep(stateAt(START, { selectedSquare: 'g1' }), 'g1', 'g3', 'white')).toEqual(
      cleared,
    );
    expect(selectDropStep(stateAt(START, { selectedSquare: 'g1' }), 'g1', null, 'white')).toEqual(
      cleared,
    );
  });

  it('asks for the promotion piece on a drop onto the last rank', () => {
    expect(
      selectDropStep(stateAt(WHITE_PROMOTES), 'b7', 'a8', 'white').state.pendingPromotion,
    ).toEqual({
      fromSquare: 'b7',
      toSquare: 'a8',
    });
  });
});

describe('the promotion choice', () => {
  it('plays the chosen piece, a capture when the pawn takes', () => {
    const pending = stateAt(WHITE_PROMOTES, {
      selectedSquare: 'b7',
      pendingPromotion: { fromSquare: 'b7', toSquare: 'a8' },
    });
    expect(selectPromotionStep(pending, 'n')).toEqual({
      state: stateAt(WHITE_PROMOTES),
      move: { uci: 'b7a8n', isCapture: true },
    });
    const straight = { ...pending, pendingPromotion: { fromSquare: 'b7', toSquare: 'b8' } };
    expect(selectPromotionStep(straight, 'q').move).toEqual({ uci: 'b7b8q', isCapture: false });
  });

  it('plays nothing when no promotion is pending', () => {
    expect(selectPromotionStep(stateAt(START, { selectedSquare: 'e2' }), 'q')).toEqual({
      state: stateAt(START),
      move: null,
    });
  });

  it('counts a promotion the position no longer allows as no capture', () => {
    const stale = stateAt(START, { pendingPromotion: { fromSquare: 'b7', toSquare: 'a8' } });
    expect(selectPromotionStep(stale, 'q').move).toEqual({ uci: 'b7a8q', isCapture: false });
  });

  it('offers the queen first, then the knight, the rook and the bishop', () => {
    expect(PROMOTION_PIECES).toEqual(['q', 'n', 'r', 'b']);
  });

  it('stacks the white choices down from the promotion square when White is at the bottom', () => {
    expect(listPromotionChoices({ fromSquare: 'b7', toSquare: 'a8' }, 'white')).toEqual([
      {
        piece: 'q',
        labelKey: 'board.promotion.queen',
        pieceType: 'wQ',
        leftPercent: 0,
        topPercent: 0,
      },
      {
        piece: 'n',
        labelKey: 'board.promotion.knight',
        pieceType: 'wN',
        leftPercent: 0,
        topPercent: 12.5,
      },
      {
        piece: 'r',
        labelKey: 'board.promotion.rook',
        pieceType: 'wR',
        leftPercent: 0,
        topPercent: 25,
      },
      {
        piece: 'b',
        labelKey: 'board.promotion.bishop',
        pieceType: 'wB',
        leftPercent: 0,
        topPercent: 37.5,
      },
    ]);
  });

  it('stacks the white choices up from the bottom edge when the board is turned for Black', () => {
    expect(
      listPromotionChoices({ fromSquare: 'b7', toSquare: 'b8' }, 'black').map((choice) => [
        choice.pieceType,
        choice.leftPercent,
        choice.topPercent,
      ]),
    ).toEqual([
      ['wQ', 75, 87.5],
      ['wN', 75, 75],
      ['wR', 75, 62.5],
      ['wB', 75, 50],
    ]);
  });

  it('places the black choices on the side of the first rank', () => {
    expect(
      listPromotionChoices({ fromSquare: 'g2', toSquare: 'g1' }, 'black').map((choice) => [
        choice.pieceType,
        choice.leftPercent,
        choice.topPercent,
      ]),
    ).toEqual([
      ['bQ', 12.5, 0],
      ['bN', 12.5, 12.5],
      ['bR', 12.5, 25],
      ['bB', 12.5, 37.5],
    ]);
    expect(
      listPromotionChoices({ fromSquare: 'g2', toSquare: 'h1' }, 'white').map((choice) => [
        choice.pieceType,
        choice.leftPercent,
        choice.topPercent,
      ]),
    ).toEqual([
      ['bQ', 87.5, 87.5],
      ['bN', 87.5, 75],
      ['bR', 87.5, 62.5],
      ['bB', 87.5, 50],
    ]);
  });

  it('offers nothing while no promotion is pending', () => {
    expect(listPromotionChoices(null, 'white')).toEqual([]);
  });
});

describe('a right click on the board', () => {
  it('marks the square it was pressed and released on, and drops the selection', () => {
    const pressed = selectRightPressState(stateAt(START, { selectedSquare: 'e2' }), 'd4');
    expect(pressed.rightPressSquare).toBe('d4');
    expect(selectRightReleaseState(pressed, 'd4')).toEqual(
      stateAt(START, { markedSquares: ['d4'] }),
    );
  });

  it('unmarks a marked square and keeps the others', () => {
    const pressed = stateAt(START, { markedSquares: ['d4', 'e5'], rightPressSquare: 'd4' });
    expect(selectRightReleaseState(pressed, 'd4').markedSquares).toEqual(['e5']);
  });

  it('marks nothing when the press ends on another square, as an arrow does', () => {
    const pressed = stateAt(START, {
      selectedSquare: 'e2',
      markedSquares: ['e5'],
      rightPressSquare: 'g8',
    });
    expect(selectRightReleaseState(pressed, 'f6')).toEqual({ ...pressed, rightPressSquare: null });
  });
});

const AFTER_E4_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const KNIGHT_OUT = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
const KNIGHTS_OUT = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
const KNIGHT_TAKEN = 'r1bqkbnr/pppp1ppp/8/4p3/4P3/5n2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
const ROOK_ON_F1 = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 2 3';
const WHITE_CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const BLACK_TO_MOVE_BEFORE_PROMOTION = 'r3k3/1P6/8/8/8/8/8/4K3 b - - 0 1';

describe('a move played before the opponent has answered', () => {
  const waiting = stateAt(KNIGHT_OUT, { selectedSquare: 'f1' });
  const queued = stateAt(KNIGHT_OUT, { queuedMove: { fromSquare: 'f1', toSquare: 'b5' } });

  it('waits its turn, by a tap and by a drop', () => {
    expect(selectTapStep(waiting, 'b5', 'white')).toEqual({ state: queued, move: null });
    expect(selectDropStep(waiting, 'f1', 'b5', 'white')).toEqual({ state: queued, move: null });
    expect(listQueuedSquares(queued)).toEqual(['f1', 'b5']);
    expect(listQueuedSquares(waiting)).toEqual([]);
  });

  it('shows no target and aims at none while the opponent thinks', () => {
    expect(listSelectedTargets(waiting)).toEqual([]);
    expect(listAimedSquares(waiting, 'f1', 'white')).toEqual([]);
    expect(listAimedSquares(stateAt(START), 'g1', 'white')).toEqual(['f3', 'h3']);
  });

  it('is refused to a square the piece never reaches, and from an empty square', () => {
    expect(selectTapStep(waiting, 'f4', 'white')).toEqual({
      state: stateAt(KNIGHT_OUT),
      move: null,
    });
    expect(selectDropStep(stateAt(KNIGHT_OUT), 'e6', 'e5', 'white').state.queuedMove).toBeNull();
  });

  it('switches to another piece instead of queueing a move onto it', () => {
    expect(selectTapStep(waiting, 'd1', 'white')).toEqual({
      state: stateAt(KNIGHT_OUT, { selectedSquare: 'd1' }),
      move: null,
    });
  });

  it('is dropped by a new selection', () => {
    expect(selectDragStartState(queued, 'd2', 'white')).toEqual(
      stateAt(KNIGHT_OUT, { selectedSquare: 'd2' }),
    );
  });

  it('survives the answer of the opponent, and is due then', () => {
    const answered = { previousFen: KNIGHT_OUT, fen: KNIGHTS_OUT };
    const kept = selectCurrentPointerState(queued, answered, 'white');
    expect(kept).toEqual(stateAt(KNIGHTS_OUT, { queuedMove: queued.queuedMove }));
    expect(isQueuedMoveDue(kept, 'white')).toBe(true);
    expect(isQueuedMoveDue(queued, 'white')).toBe(false);
    expect(isQueuedMoveDue(stateAt(KNIGHTS_OUT), 'white')).toBe(false);
    expect(selectQueuedStep(kept)).toEqual({
      state: stateAt(KNIGHTS_OUT),
      move: { uci: 'f1b5', isCapture: false },
    });
  });

  it('is kept on another position of the same ply', () => {
    const otherAnswer = KNIGHT_OUT.replace('/pppp', '/ppp1');
    const samePly = { previousFen: KNIGHT_OUT, fen: otherAnswer };
    expect(selectCurrentPointerState(queued, samePly, 'white').queuedMove).toEqual(
      queued.queuedMove,
    );
  });

  it('is dropped when the move before it is taken back', () => {
    const takenBack = { previousFen: KNIGHT_OUT, fen: AFTER_E4_E5 };
    expect(selectCurrentPointerState(queued, takenBack, 'white')).toEqual(stateAt(AFTER_E4_E5));
    const waitingWithBlack = stateAt(AFTER_E4_E5, {
      queuedMove: { fromSquare: 'b8', toSquare: 'c6' },
    });
    const backToBlack = {
      previousFen: AFTER_E4_E5,
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    };
    expect(selectCurrentPointerState(waitingWithBlack, backToBlack, 'black').queuedMove).toBeNull();
  });

  it('keeps a selected piece through the answer of the opponent', () => {
    const answered = { previousFen: KNIGHT_OUT, fen: KNIGHTS_OUT };
    expect(selectCurrentPointerState(waiting, answered, 'white')).toEqual(
      stateAt(KNIGHTS_OUT, { selectedSquare: 'f1' }),
    );
    expect(selectCurrentPointerState(waiting, answered, 'none')).toEqual(stateAt(KNIGHTS_OUT));
  });

  it('drops the selection when another piece of the reader stands there', () => {
    const swapped = { previousFen: KNIGHT_OUT, fen: ROOK_ON_F1 };
    expect(selectCurrentPointerState(waiting, swapped, 'white')).toEqual(stateAt(ROOK_ON_F1));
  });

  it('is forgotten when its piece is taken, or when another position is shown', () => {
    const knight = stateAt(KNIGHT_OUT, {
      selectedSquare: 'f3',
      queuedMove: { fromSquare: 'f3', toSquare: 'e5' },
    });
    const taken = { previousFen: KNIGHT_OUT, fen: KNIGHT_TAKEN };
    expect(selectCurrentPointerState(knight, taken, 'white')).toEqual(stateAt(KNIGHT_TAKEN));
    const nextCard = { previousFen: KNIGHTS_OUT, fen: AFTER_E4_E5 };
    expect(selectCurrentPointerState(queued, nextCard, 'white')).toEqual(stateAt(AFTER_E4_E5));
    expect(selectCurrentPointerState(waiting, nextCard, 'white')).toEqual(stateAt(AFTER_E4_E5));
  });

  it('plays nothing once the answer made it illegal', () => {
    const blocked = stateAt(START, { queuedMove: { fromSquare: 'f1', toSquare: 'b5' } });
    expect(selectQueuedStep(blocked)).toEqual({ state: stateAt(START), move: null });
    expect(selectQueuedStep(stateAt(START))).toEqual({ state: stateAt(START), move: null });
  });

  it('promotes to a queen, and counts a capture', () => {
    const waitingPawn = stateAt(BLACK_TO_MOVE_BEFORE_PROMOTION);
    const drop = selectDropStep(waitingPawn, 'b7', 'a8', 'white');
    expect(drop.state.queuedMove).toEqual({ fromSquare: 'b7', toSquare: 'a8' });
    const due = stateAt(WHITE_PROMOTES, { queuedMove: drop.state.queuedMove });
    expect(selectQueuedStep(due).move).toEqual({ uci: 'b7a8q', isCapture: true });
  });
});

describe('a press on the board', () => {
  it('selects a piece of the side that may move before the finger is up', () => {
    expect(selectPressState(stateAt(START), 'g1', 'white')).toEqual(
      stateAt(START, { selectedSquare: 'g1' }),
    );
    expect(selectPressState(stateAt(START, { selectedSquare: 'g1' }), 'b1', 'white')).toEqual(
      stateAt(START, { selectedSquare: 'b1' }),
    );
  });

  it('leaves the king selected when the rook it castles with is pressed', () => {
    const king = stateAt(WHITE_CASTLES, { selectedSquare: 'e1' });
    expect(selectPressState(king, 'h1', 'white')).toBe(king);
    expect(selectTapStep(king, 'h1', 'white').move).toEqual({ uci: 'e1g1', isCapture: false });
    expect(selectDropStep(king, 'e1', 'a1', 'white').move).toEqual({
      uci: 'e1c1',
      isCapture: false,
    });
  });

  it('grabs only the pieces of the side that may move', () => {
    expect(isPieceGrabbable(START, 'g1', 'white')).toBe(true);
    expect(isPieceGrabbable(START, 'g8', 'white')).toBe(false);
    expect(isPieceGrabbable(START, 'e4', 'white')).toBe(false);
    expect(readPieceType(START, 'g8')).toBe('bN');
    expect(readPieceType(START, 'e4')).toBeNull();
  });
});

describe('where a dropped piece rests', () => {
  it('rests on the square of the move once it is accepted, and nowhere when it is refused', () => {
    const step = selectDropStep(stateAt(START), 'g1', 'f3', 'white');
    expect(selectLanding(step, true)).toEqual({ square: 'f3', isChoiceAsked: false });
    expect(selectLanding(step, false)).toEqual({ square: null, isChoiceAsked: false });
    const illegal = selectDropStep(stateAt(START), 'g1', 'g3', 'white');
    expect(selectLanding(illegal, true)).toEqual({ square: null, isChoiceAsked: false });
  });

  it('rests on the king square when the king is dropped on its rook', () => {
    const step = selectDropStep(stateAt(WHITE_CASTLES), 'e1', 'h1', 'white');
    expect(selectLanding(step, true).square).toBe('g1');
  });

  it('waits on the last rank while the promotion piece is chosen', () => {
    const step = selectDropStep(stateAt(WHITE_PROMOTES), 'b7', 'a8', 'white');
    expect(selectLanding(step, false)).toEqual({ square: 'a8', isChoiceAsked: true });
  });
});
