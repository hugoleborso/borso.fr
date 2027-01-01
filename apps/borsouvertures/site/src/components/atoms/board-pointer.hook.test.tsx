// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '@/i18n/i18n';
import { BoardView } from './BoardView';
import type { BoardMover } from './board-gesture.utils';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const KNIGHT_OUT = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1';
const KNIGHTS_OUT = 'r1bqkbnr/pppppppp/2n5/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2';
const CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const CASTLES_AFTER_BLACK = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1';
const KING_ANSWERS = 'r6r/4k3/8/8/8/8/8/R3K2R w KQ - 1 2';
const ROOK_GUARDS_F1 = 'r3kr2/8/8/8/8/8/8/R3K2R w KQq - 1 2';
const PROMOTES = 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1';
const PROMOTED = 'Q3k3/8/8/8/8/8/8/4K3 b - - 0 1';
const BOARD_WIDTH_PX = 320;
const SQUARE_PX = 40;
const FILES = 'abcdefgh';
const FINGER = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
const MOUSE = { ...FINGER, pointerType: 'mouse' };
const SECOND_POINTER = { ...MOUSE, pointerId: 9 };
const QUEUED_COLOUR = 'rgba(58, 96, 168, 0.65)';

interface Point {
  clientX: number;
  clientY: number;
}

interface BoardOptions {
  fen?: string;
  mover?: BoardMover;
  onMove?: (uci: string) => boolean;
  onQueuedMove?: (uci: string) => boolean;
  onSquareTap?: (square: string) => void;
}

function buildBoard({
  fen = START,
  mover = 'white',
  onMove = () => true,
  onQueuedMove = onMove,
  onSquareTap = () => undefined,
}: BoardOptions) {
  return (
    <BoardView
      orientation="white"
      fen={fen}
      onMove={onMove}
      onQueuedMove={onQueuedMove}
      mover={mover}
      arrowMoves={[]}
      highlightSquares={{}}
      boardStyleId="chesscom"
      mark={null}
      evaluationBar={null}
      isMoveSoundOn={false}
      onSquareTap={onSquareTap}
    />
  );
}

function getSquare(square: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-square="${square}"]`);
  if (element === null) throw new Error(`no square ${square}`);
  return element;
}

function getPiece(square: string): HTMLElement {
  const piece = getSquare(square).querySelector<HTMLElement>('[data-board-piece]');
  if (piece === null) throw new Error(`no piece on ${square}`);
  return piece;
}

function locate(square: string, shiftX = 0, shiftY = 0): Point {
  return {
    clientX: (FILES.indexOf(square.charAt(0)) + 0.5) * SQUARE_PX + shiftX,
    clientY: (8.5 - Number(square.charAt(1))) * SQUARE_PX + shiftY,
  };
}

function press(square: string): HTMLElement {
  const element = getSquare(square);
  fireEvent.pointerDown(element, { ...FINGER, ...locate(square) });
  return element;
}

function flick(fromSquare: string, point: Point): void {
  const element = getSquare(fromSquare);
  act(() => {
    for (const [name, place] of [
      ['pointerdown', locate(fromSquare)],
      ['pointermove', point],
      ['pointerup', point],
    ] as const) {
      element.dispatchEvent(new PointerEvent(name, { ...FINGER, ...place, bubbles: true }));
    }
  });
}

function tap(square: string, tremblePx = 0): void {
  const element = press(square);
  const point = { ...FINGER, ...locate(square, tremblePx) };
  if (tremblePx !== 0) fireEvent.pointerMove(element, point);
  fireEvent.pointerUp(element, point);
}

function readLayer(square: HTMLElement): CSSStyleDeclaration {
  const layer = square.lastElementChild;
  if (!(layer instanceof HTMLElement)) throw new TypeError('a square has no layer');
  return layer.style;
}

function listDottedSquares(): string[] {
  return [...document.querySelectorAll<HTMLElement>('[data-square]')]
    .filter((square) => readLayer(square).backgroundImage.includes('gradient'))
    .map((square) => String(square.dataset.square));
}

function readColour(square: string): string {
  return readLayer(getSquare(square)).backgroundColor;
}

function getHandlers(): HTMLElement {
  const handlers = document.querySelector<HTMLElement>('[data-board-side] > div');
  if (handlers === null) throw new Error('no board');
  return handlers;
}

function readAim(): string | null {
  const aim = document.querySelector<HTMLElement>('[data-board-aim]');
  return aim === null || aim.hidden ? null : aim.style.translate;
}

function spyOnAnimations() {
  const animate = vi.fn(() => ({ cancel: () => undefined }));
  Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  return {
    listAnimatedPieces: () =>
      animate.mock.contexts
        .filter((node): node is HTMLElement => node instanceof HTMLElement)
        .filter((node) => 'boardPiece' in node.dataset)
        .map((node) => node.closest<HTMLElement>('[data-square]')?.dataset.square),
    listKeyframes: () => animate.mock.calls,
    forget: () => animate.mockClear(),
  };
}

const onHandlerError = vi.fn();

beforeEach(async () => {
  onHandlerError.mockClear();
  window.addEventListener('error', onHandlerError);
  await i18next.changeLanguage('en');
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, BOARD_WIDTH_PX, BOARD_WIDTH_PX),
  );
});

afterEach(() => {
  window.removeEventListener('error', onHandlerError);
  if (onHandlerError.mock.calls.length > 0) throw new Error('an event handler threw');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Reflect.deleteProperty(Element.prototype, 'animate');
});

// @FollowsBlueprint test-component-render
describe('a finger on the board', () => {
  it('selects the piece as soon as it is pressed', () => {
    render(buildBoard({}));
    press('g1');
    expect(listDottedSquares()).toEqual(['f3', 'h3']);
  });

  it('plays a drag too quick for the page to draw it', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    flick('g1', locate('f3'));
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('plays a drop that lands a few pixels beside the target', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    flick('g1', locate('f3', 0, -25));
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('takes a trembling tap as a tap, to select and to unselect', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    tap('g1', 4);
    expect(getPiece('g1').style.translate).toBe('');
    expect(listDottedSquares()).toEqual(['f3', 'h3']);
    tap('g1', 4);
    expect(listDottedSquares()).toEqual([]);
    tap('g1');
    tap('f3', -4);
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('plays a tap once, though the browser sends a click after it', () => {
    const onSquareTap = vi.fn();
    render(buildBoard({ onSquareTap }));
    tap('g1');
    fireEvent.click(getSquare('g1'), { button: 0 });
    expect(onSquareTap.mock.calls).toEqual([['g1']]);
    expect(listDottedSquares()).toEqual(['f3', 'h3']);
  });

  it('castles when the king is put on its rook, by a drag and by taps', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ fen: CASTLES, onMove }));
    flick('e1', locate('h1'));
    tap('e1');
    tap('a1');
    expect(onMove.mock.calls).toEqual([['e1g1'], ['e1c1']]);
  });

  it('carries the piece above the finger, and lets it go home when the system takes the touch', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    const square = press('g1');
    fireEvent.pointerMove(square, { ...FINGER, ...locate('f3') });
    expect(getPiece('g1').style.translate).toBe('-40px calc(-80px + var(--board-lift-y))');
    expect(document.querySelector('[data-board-aim]')?.hasAttribute('hidden')).toBe(false);
    fireEvent.pointerCancel(square, { ...FINGER, ...locate('f3') });
    expect(getPiece('g1').style.translate).toBe('');
    expect(document.querySelector('[data-board-aim]')?.hasAttribute('hidden')).toBe(true);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('ignores a second finger while the first one holds a piece', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    const square = press('g1');
    const second = { ...FINGER, pointerId: 2, isPrimary: false };
    fireEvent.pointerDown(getSquare('b1'), { ...second, ...locate('b1') });
    fireEvent.pointerUp(getSquare('b1'), { ...second, ...locate('c3') });
    fireEvent.pointerMove(square, { ...FINGER, ...locate('f3') });
    fireEvent.pointerUp(square, { ...FINGER, ...locate('f3') });
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('puts the piece back on an illegal square', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    flick('g1', locate('e5'));
    expect(onMove).not.toHaveBeenCalled();
    expect(getPiece('g1').style.translate).toBe('');
  });
});

describe('a press that is no plain tap nor drag', () => {
  it('shows a closed hand and the aimed square for the time of the drag', () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(10, 20, BOARD_WIDTH_PX, BOARD_WIDTH_PX),
    );
    render(buildBoard({}));
    const square = getSquare('g1');
    const pressed = { ...FINGER, ...locate('g1', 10, 20) };
    const aimed = { ...FINGER, ...locate('f3', 10, 20) };
    fireEvent.pointerDown(square, pressed);
    expect(getHandlers().style.cursor).toBe('');
    fireEvent.pointerMove(square, aimed);
    expect([getHandlers().style.cursor, readAim()]).toEqual(['grabbing', '220px 220px']);
    fireEvent.pointerUp(square, aimed);
    expect([getHandlers().style.cursor, readAim()]).toEqual(['', null]);
  });

  it('shows the squares of the rook when it is dragged after its king was chosen', () => {
    render(buildBoard({ fen: CASTLES }));
    tap('e1');
    const rook = press('h1');
    expect(listDottedSquares()).toContain('e2');
    fireEvent.pointerMove(rook, { ...FINGER, ...locate('h3') });
    expect(listDottedSquares()).not.toContain('e2');
    expect(listDottedSquares()).toContain('h3');
  });

  it('leaves the pieces of the opponent where they are', () => {
    render(buildBoard({}));
    const square = press('g8');
    fireEvent.pointerMove(square, { ...FINGER, ...locate('f6') });
    expect(getPiece('g8').style.translate).toBe('');
  });

  it('plays a tap a few pixels beside the target', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    tap('g1');
    const point = { ...FINGER, ...locate('f3', 0, -25) };
    fireEvent.pointerDown(getSquare('f4'), point);
    fireEvent.pointerUp(getSquare('f4'), point);
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('takes a finger that slid over the empty squares for no tap', () => {
    const onSquareTap = vi.fn();
    render(buildBoard({ onSquareTap }));
    fireEvent.pointerUp(press('e4'), { ...FINGER, ...locate('b6') });
    expect(onSquareTap).not.toHaveBeenCalled();
  });

  it('ignores a press far from the board, and a pointer that only passes over it', () => {
    const onSquareTap = vi.fn();
    render(buildBoard({ onSquareTap }));
    const far = { ...FINGER, clientX: -100, clientY: 0 };
    fireEvent.pointerMove(getSquare('e4'), { ...MOUSE, ...locate('e4') });
    fireEvent.pointerUp(getSquare('e4'), { ...MOUSE, ...locate('e4') });
    fireEvent.pointerDown(getSquare('a8'), far);
    fireEvent.pointerUp(getSquare('a8'), far);
    expect(onSquareTap).not.toHaveBeenCalled();
  });

  it('keeps the first press when a mouse joins it, and when another pointer is taken away', () => {
    const onMove = vi.fn(() => true);
    render(buildBoard({ onMove }));
    const square = press('g1');
    fireEvent.pointerDown(getSquare('b1'), { ...SECOND_POINTER, ...locate('b1') });
    fireEvent.pointerCancel(getSquare('b1'), { ...SECOND_POINTER, ...locate('b1') });
    fireEvent.pointerMove(square, { ...FINGER, ...locate('f3') });
    fireEvent.pointerUp(square, { ...FINGER, ...locate('f3') });
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('forgets a press the system takes before the piece has moved', () => {
    const onSquareTap = vi.fn();
    render(buildBoard({ onSquareTap }));
    const square = press('g1');
    fireEvent.pointerCancel(square, { ...FINGER, ...locate('g1') });
    fireEvent.pointerUp(square, { ...FINGER, ...locate('g1') });
    expect(onSquareTap).not.toHaveBeenCalled();
  });

  it('selects nothing under the right button of the mouse', () => {
    render(buildBoard({}));
    fireEvent.pointerDown(getSquare('g1'), { ...MOUSE, ...locate('g1'), button: 2 });
    expect(listDottedSquares()).toEqual([]);
  });

  it('sends a piece home on a right click during a mouse drag, not on the long press of a finger', () => {
    render(buildBoard({}));
    const square = getSquare('g1');
    fireEvent.contextMenu(square);
    fireEvent.pointerDown(square, { ...MOUSE, ...locate('g1') });
    fireEvent.pointerMove(square, { ...MOUSE, ...locate('f3') });
    fireEvent.contextMenu(square);
    expect(getPiece('g1').style.translate).toBe('');
    press('g1');
    fireEvent.pointerMove(square, { ...FINGER, ...locate('f3') });
    fireEvent.contextMenu(square);
    expect(getPiece('g1').style.translate).not.toBe('');
  });

  it('keeps the left button and the touch from the drag of the board library', () => {
    const onSquareTap = vi.fn();
    render(buildBoard({ onSquareTap }));
    const square = getSquare('g1');
    expect(fireEvent.mouseDown(square, { button: 0 })).toBe(false);
    expect(fireEvent.mouseDown(square, { button: 2 })).toBe(true);
    const touch = { clientX: 1, clientY: 1 };
    fireEvent.touchStart(square, { touches: [touch], changedTouches: [touch] });
    fireEvent.touchEnd(square, { touches: [], changedTouches: [touch] });
    expect(onSquareTap).not.toHaveBeenCalled();
  });
});

describe('the right button of the mouse', () => {
  it('marks a square, until the next tap', () => {
    render(buildBoard({}));
    const square = getSquare('d4');
    fireEvent.mouseDown(square, { button: 2 });
    fireEvent.mouseUp(square, { button: 2 });
    expect(readColour('d4')).toBe('rgba(213, 43, 30, 0.6)');
    fireEvent.mouseDown(square, { button: 0 });
    fireEvent.mouseUp(square, { button: 0 });
    fireEvent.click(square);
    expect(readColour('d4')).toBe('');
  });

  it('marks nothing unless it is both pressed and released there', () => {
    render(buildBoard({}));
    const square = getSquare('d4');
    fireEvent.mouseDown(square, { button: 0 });
    fireEvent.mouseUp(square, { button: 2 });
    fireEvent.mouseDown(square, { button: 2 });
    fireEvent.mouseUp(square, { button: 0 });
    expect(readColour('d4')).toBe('');
  });
});

describe('a move played while the opponent answers', () => {
  it('waits on the board, then plays once the answer has landed', () => {
    vi.useFakeTimers();
    const onMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: KNIGHT_OUT, onMove }));
    flick('b1', locate('c3'));
    expect(onMove).not.toHaveBeenCalled();
    expect([readColour('b1'), readColour('c3')]).toEqual([QUEUED_COLOUR, QUEUED_COLOUR]);
    rerender(buildBoard({ fen: KNIGHTS_OUT, onMove }));
    act(() => {
      vi.runAllTimers();
    });
    expect(onMove.mock.calls).toEqual([['b1c3']]);
  });

  it('reaches the queued handler of a board that gives one, and not the other', () => {
    vi.useFakeTimers();
    const onMove = vi.fn(() => true);
    const onQueuedMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: KNIGHT_OUT, onMove, onQueuedMove }));
    flick('b1', locate('c3'));
    answer(rerender, { fen: KNIGHTS_OUT, onMove, onQueuedMove });
    expect(onQueuedMove.mock.calls).toEqual([['b1c3']]);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('keeps the piece selected through the answer', () => {
    const onMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: KNIGHT_OUT, onMove }));
    tap('b1');
    rerender(buildBoard({ fen: KNIGHTS_OUT, onMove }));
    tap('c3');
    expect(onMove.mock.calls).toEqual([['b1c3']]);
  });
});

function answer(rerender: (board: ReactElement) => void, options: BoardOptions): void {
  rerender(buildBoard(options));
  act(() => {
    vi.runAllTimers();
  });
}

describe('castling by the king on its rook while the opponent answers', () => {
  const castlings = [
    { rook: 'h1', landing: 'g1' },
    { rook: 'a1', landing: 'c1' },
  ];

  it.each(castlings)('plays a drag onto $rook once the answer has landed', ({ rook, landing }) => {
    vi.useFakeTimers();
    const onMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: CASTLES_AFTER_BLACK, onMove }));
    flick('e1', locate(rook));
    expect([readColour('e1'), readColour(landing)]).toEqual([QUEUED_COLOUR, QUEUED_COLOUR]);
    answer(rerender, { fen: KING_ANSWERS, onMove });
    expect(onMove.mock.calls).toEqual([[`e1${landing}`]]);
  });

  it.each(castlings)('plays taps on the king and $rook too', ({ rook, landing }) => {
    vi.useFakeTimers();
    const onMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: CASTLES_AFTER_BLACK, onMove }));
    tap('e1');
    tap(rook);
    answer(rerender, { fen: KING_ANSWERS, onMove });
    expect(onMove.mock.calls).toEqual([[`e1${landing}`]]);
  });

  it('sends the king home when the answer makes the castling illegal', () => {
    vi.useFakeTimers();
    const onMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: CASTLES_AFTER_BLACK, onMove }));
    flick('e1', locate('h1'));
    answer(rerender, { fen: ROOK_GUARDS_F1, onMove });
    expect(onMove).not.toHaveBeenCalled();
    expect(getPiece('e1').style.translate).toBe('');
    expect([readColour('e1'), readColour('g1')]).toEqual(['', '']);
  });
});

describe('the pieces in motion', () => {
  it('highlights each move in turn', () => {
    const { rerender } = render(buildBoard({}));
    rerender(buildBoard({ fen: KNIGHT_OUT }));
    const colour = readColour('f3');
    expect(colour).not.toBe('');
    rerender(buildBoard({ fen: KNIGHTS_OUT }));
    expect([readColour('f3'), readColour('b8'), readColour('c6')]).toEqual(['', colour, colour]);
  });

  it('slides a tapped move and the move of the opponent', () => {
    const animations = spyOnAnimations();
    const { rerender } = render(buildBoard({}));
    expect(animations.listAnimatedPieces()).toEqual([]);
    tap('g1');
    tap('f3');
    rerender(buildBoard({ fen: KNIGHT_OUT }));
    expect(animations.listAnimatedPieces()).toEqual(['f3']);
    rerender(buildBoard({ fen: KNIGHTS_OUT }));
    expect(animations.listAnimatedPieces()).toEqual(['f3', 'c6']);
  });

  it('leaves a dropped piece still once it has landed', () => {
    const animations = spyOnAnimations();
    const { rerender } = render(buildBoard({}));
    flick('g1', locate('f3'));
    expect(getPiece('g1').style.translate).toBe('-40px -80px');
    rerender(buildBoard({ fen: KNIGHT_OUT }));
    expect(animations.listAnimatedPieces()).toEqual([]);
    expect(animations.listKeyframes()).toEqual([]);
  });

  it('slides a piece straight to its square, and starts nothing else on it', () => {
    const animations = spyOnAnimations();
    const { rerender } = render(buildBoard({}));
    rerender(buildBoard({ fen: KNIGHT_OUT }));
    expect(animations.listKeyframes()).toEqual([
      [
        [
          { transform: 'translate(100%, 200%)', zIndex: 10 },
          { transform: 'translate(0, 0)', zIndex: 10 },
        ],
        { duration: expect.any(Number), easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)' },
      ],
    ]);
    const drawings = [...getPiece('f3').querySelectorAll<HTMLElement>('*')];
    expect(drawings.map((drawing) => drawing.style.animation).join('')).toBe('');
  });

  it('shows the taken piece while the other one slides onto it', () => {
    const { rerender } = render(buildBoard({ fen: PROMOTES }));
    rerender(buildBoard({ fen: PROMOTED }));
    const taken = document.querySelector<HTMLElement>('[data-taken-piece]');
    expect([taken?.style.left, taken?.style.top]).toEqual(['0%', '0%']);
  });

  it('sends a pawn home when the promotion it was dropped on is cancelled', () => {
    render(buildBoard({ fen: PROMOTES }));
    flick('b7', locate('b8'));
    expect(getPiece('b7').style.translate).toBe('0px -40px');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the promotion' }));
    expect(getPiece('b7').style.translate).toBe('');
  });

  it.each([
    { isAccepted: true, place: '0px -40px' },
    { isAccepted: false, place: '' },
  ])('holds a promoted pawn only when the move is accepted: $isAccepted', (promotion) => {
    render(buildBoard({ fen: PROMOTES, onMove: () => promotion.isAccepted }));
    flick('b7', locate('b8'));
    fireEvent.click(screen.getByRole('button', { name: 'Promote to a queen' }));
    expect(getPiece('b7').style.translate).toBe(promotion.place);
  });
});
