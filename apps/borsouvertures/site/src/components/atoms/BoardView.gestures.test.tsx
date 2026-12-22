import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '@/i18n/i18n';
import { BoardView } from './BoardView';
import type { BoardMover } from './board-gesture.utils';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const KNIGHT_OUT = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1';
const KNIGHTS_OUT = 'r1bqkbnr/pppppppp/2n5/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2';
const CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const PROMOTES = 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1';
const PROMOTED = 'Q3k3/8/8/8/8/8/8/4K3 b - - 0 1';
const BOARD_WIDTH_PX = 320;
const SQUARE_PX = 40;
const FILES = 'abcdefgh';
const FINGER = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
const QUEUED_COLOUR = 'rgba(58, 96, 168, 0.65)';

interface Point {
  clientX: number;
  clientY: number;
}

interface BoardOptions {
  fen?: string;
  mover?: BoardMover;
  onMove?: (uci: string) => boolean;
  onSquareTap?: (square: string) => void;
}

function buildBoard({
  fen = START,
  mover = 'white',
  onMove = () => true,
  onSquareTap = () => undefined,
}: BoardOptions) {
  return (
    <BoardView
      orientation="white"
      fen={fen}
      onMove={onMove}
      mover={mover}
      arrows={[]}
      highlightSquares={{}}
      boardStyleId="chesscom"
      boardWidth={BOARD_WIDTH_PX}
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
    forget: () => animate.mockClear(),
  };
}

beforeEach(async () => {
  await i18next.changeLanguage('en');
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, BOARD_WIDTH_PX, BOARD_WIDTH_PX),
  );
});

afterEach(() => {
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

  it('keeps the piece selected through the answer', () => {
    const onMove = vi.fn(() => true);
    const { rerender } = render(buildBoard({ fen: KNIGHT_OUT, onMove }));
    tap('b1');
    rerender(buildBoard({ fen: KNIGHTS_OUT, onMove }));
    tap('c3');
    expect(onMove.mock.calls).toEqual([['b1c3']]);
  });
});

describe('the pieces in motion', () => {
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
    const drawing = getPiece('f3').querySelector<HTMLElement>('[data-drawn-piece]');
    expect(drawing?.style.animation).toBe('');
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
});
