// @vitest-environment jsdom
import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BoardPlayOptions, useBoardPlay } from './board-play.hook';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const KNIGHT_OUT = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1';
const KNIGHTS_OUT = 'r1bqkbnr/pppppppp/2n5/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 2';
const CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const PROMOTES = 'r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1';
const BOARD_WIDTH_PX = 320;
const SQUARE_PX = 40;
const FILES = 'abcdefgh';
const SQUARES = ['g1', 'f3', 'b1', 'e1', 'h1', 'd4', 'b7'];
const FINGER = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
const LEFT = { button: 0 };
const RIGHT = { button: 2 };
const KNIGHT = { isSparePiece: false, piece: { pieceType: 'wN' } };

function renderPlay(onMove: BoardPlayOptions['onMove'] = () => true, isMoveSoundOn = false) {
  return renderHook(() =>
    useBoardPlay({
      fen: START,
      orientation: 'white',
      mover: 'white',
      isMoveSoundOn,
      onMove,
      onQueuedMove: onMove,
      onSquareTap: () => undefined,
    }),
  ).result;
}

type BoardPlay = ReturnType<typeof useBoardPlay>;

interface PlayedBoardProps {
  options: BoardPlayOptions;
  onRender: (play: BoardPlay) => void;
}

function PlayedBoard({ options, onRender }: PlayedBoardProps) {
  const play = useBoardPlay(options);
  const { onSquareClick, onSquareMouseDown, onSquareMouseUp } = play.events;
  onRender(play);
  return (
    <div {...play.boardPointer.handlers}>
      {SQUARES.map((square) => (
        <button
          key={square}
          type="button"
          data-square={square}
          onClick={() => onSquareClick?.({ piece: null, square })}
          onMouseDown={(event) => onSquareMouseDown?.({ piece: null, square }, event)}
          onMouseUp={(event) => onSquareMouseUp?.({ piece: null, square }, event)}
        >
          <span data-board-piece />
        </button>
      ))}
    </div>
  );
}

function renderBoard(overrides: Partial<BoardPlayOptions> = {}) {
  const options: BoardPlayOptions = {
    fen: START,
    orientation: 'white',
    mover: 'white',
    isMoveSoundOn: false,
    onMove: () => true,
    onQueuedMove: () => true,
    onSquareTap: () => undefined,
    ...overrides,
  };
  const onRender = vi.fn<(play: BoardPlay) => void>();
  const { rerender } = render(<PlayedBoard options={options} onRender={onRender} />);
  return {
    readPlay: (): BoardPlay => {
      const play = onRender.mock.lastCall?.[0];
      if (play === undefined) throw new Error('the board was not rendered');
      return play;
    },
    showPosition: (fen: string): void => {
      rerender(<PlayedBoard options={{ ...options, fen }} onRender={onRender} />);
    },
  };
}

function getSquare(square: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-square="${square}"]`);
  if (element === null) throw new Error(`no square ${square}`);
  return element;
}

function readPlace(square: string): string | undefined {
  return getSquare(square).querySelector<HTMLElement>('[data-board-piece]')?.style.translate;
}

function locate(square: string) {
  return {
    ...FINGER,
    clientX: (FILES.indexOf(square.charAt(0)) + 0.5) * SQUARE_PX,
    clientY: (8.5 - Number(square.charAt(1))) * SQUARE_PX,
  };
}

function tap(square: string): void {
  fireEvent.pointerDown(getSquare(square), locate(square));
  fireEvent.pointerUp(getSquare(square), locate(square));
}

function drag(fromSquare: string, toSquare: string): void {
  const element = getSquare(fromSquare);
  fireEvent.pointerDown(element, locate(fromSquare));
  fireEvent.pointerMove(element, locate(toSquare));
  fireEvent.pointerUp(element, locate(toSquare));
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, BOARD_WIDTH_PX, BOARD_WIDTH_PX),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-component-render
describe('a piece moved with the keyboard', () => {
  it('is selected when it is lifted, and a piece from outside the board selects nothing', () => {
    const play = renderPlay();
    act(() => play.current.events.onPieceDrag?.({ ...KNIGHT, square: null }));
    expect(play.current.pointer.selectedSquare).toBeNull();
    act(() => play.current.events.onPieceDrag?.({ ...KNIGHT, square: 'g1' }));
    expect(play.current.pointer.selectedSquare).toBe('g1');
  });

  it('is one of the reader, never of the opponent', () => {
    const { canDragPiece } = renderPlay().current.events;
    const canDrag = (pieceType: string) =>
      canDragPiece?.({ isSparePiece: false, piece: { pieceType }, square: 'g1' });
    expect([canDrag('wN'), canDrag('bN')]).toEqual([true, false]);
  });

  it('tells the board library whether the drop was a move', () => {
    const onMove = vi.fn(() => true);
    const play = renderPlay(onMove);
    const piece = { isSparePiece: false, position: 'g1', pieceType: 'wN' };
    const answers: unknown[] = [];
    act(() => {
      for (const targetSquare of ['g3', 'f3']) {
        const drop = { piece, sourceSquare: 'g1', targetSquare };
        answers.push(play.current.events.onPieceDrop?.(drop));
      }
    });
    expect(answers).toEqual([false, true]);
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('is heard when it is accepted and the sound is on', () => {
    const openAudio = vi.fn(() => {
      throw new Error('no audio here');
    });
    vi.stubGlobal('AudioContext', openAudio);
    const piece = { isSparePiece: false, position: 'g1', pieceType: 'wN' };
    const drop = { piece, sourceSquare: 'g1', targetSquare: 'f3' };
    const silent = renderPlay(() => true, false);
    const refused = renderPlay(() => false, true);
    act(() => {
      silent.current.events.onPieceDrop?.(drop);
      refused.current.events.onPieceDrop?.(drop);
    });
    expect(openAudio).not.toHaveBeenCalled();
    const heard = renderPlay(() => true, true);
    act(() => void heard.current.events.onPieceDrop?.(drop));
    expect(openAudio).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('the positions of a game', () => {
  it('remembers the position just before the one shown', () => {
    const { readPlay, showPosition } = renderBoard();
    expect(readPlay().previousFen).toBeNull();
    showPosition(KNIGHT_OUT);
    expect(readPlay().previousFen).toBe(START);
    showPosition(KNIGHTS_OUT);
    expect(readPlay().previousFen).toBe(KNIGHT_OUT);
  });

  it('slides a piece he did not drop himself', () => {
    const watched = renderBoard();
    watched.showPosition(KNIGHT_OUT);
    expect(watched.readPlay().slides).toEqual([
      { fromSquare: 'g1', toSquare: 'f3', takenPiece: null },
    ]);
  });

  it('leaves still a piece he dropped on its square', () => {
    const { readPlay, showPosition } = renderBoard();
    drag('g1', 'f3');
    showPosition(KNIGHT_OUT);
    expect(readPlay().slides).toEqual([]);
  });
});

describe('a piece moved with a finger', () => {
  it('is selected as soon as it is pressed', () => {
    const { readPlay } = renderBoard();
    fireEvent.pointerDown(getSquare('g1'), locate('g1'));
    expect(readPlay().pointer.selectedSquare).toBe('g1');
  });

  it('is selected by a tap and played by the next one', () => {
    const onMove = vi.fn(() => true);
    const onSquareTap = vi.fn();
    const { readPlay } = renderBoard({ onMove, onSquareTap });
    tap('g1');
    expect(readPlay().pointer.selectedSquare).toBe('g1');
    tap('f3');
    expect(onMove.mock.calls).toEqual([['g1f3']]);
    expect(onSquareTap.mock.calls).toEqual([['g1'], ['f3']]);
  });

  it('is played by a drag', () => {
    const onMove = vi.fn(() => true);
    renderBoard({ onMove });
    drag('g1', 'f3');
    expect(onMove.mock.calls).toEqual([['g1f3']]);
  });

  it('is selected once its drag starts, when its press could still castle', () => {
    const { readPlay } = renderBoard({ fen: CASTLES });
    tap('e1');
    fireEvent.pointerDown(getSquare('h1'), locate('h1'));
    expect(readPlay().pointer.selectedSquare).toBe('e1');
    fireEvent.pointerMove(getSquare('h1'), locate('h3'));
    expect(readPlay().pointer.selectedSquare).toBe('h1');
  });
});

describe('a square clicked without a finger', () => {
  it('selects its piece, then plays it', () => {
    const onMove = vi.fn(() => true);
    const onSquareTap = vi.fn();
    const { readPlay } = renderBoard({ onMove, onSquareTap });
    fireEvent.click(getSquare('g1'));
    expect(readPlay().pointer.selectedSquare).toBe('g1');
    fireEvent.click(getSquare('f3'));
    expect(onMove.mock.calls).toEqual([['g1f3']]);
    expect(onSquareTap.mock.calls).toEqual([['g1'], ['f3']]);
  });

  it.each([
    { pressed: RIGHT, released: RIGHT, marked: ['d4'] },
    { pressed: LEFT, released: RIGHT, marked: [] },
    { pressed: RIGHT, released: LEFT, marked: [] },
  ])(
    'is marked only by the right button: $pressed.button then $released.button',
    ({ pressed, released, marked }) => {
      const { readPlay } = renderBoard();
      fireEvent.mouseDown(getSquare('d4'), pressed);
      fireEvent.mouseUp(getSquare('d4'), released);
      expect(readPlay().pointer.markedSquares).toEqual(marked);
    },
  );
});

describe('a move queued while the opponent answers', () => {
  it('reaches the queued handler alone, once it is played', () => {
    const onMove = vi.fn(() => true);
    const onQueuedMove = vi.fn(() => true);
    const { readPlay, showPosition } = renderBoard({ fen: KNIGHT_OUT, onMove, onQueuedMove });
    drag('b1', 'c3');
    showPosition(KNIGHTS_OUT);
    expect(onQueuedMove).not.toHaveBeenCalled();
    act(() => {
      readPlay().playQueuedMove();
    });
    expect(onQueuedMove.mock.calls).toEqual([['b1c3']]);
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('a pawn dropped on its promotion square', () => {
  it.each([
    { isAccepted: true, place: '0px -40px' },
    { isAccepted: false, place: '' },
  ])('stays there only when the chosen move is accepted: $isAccepted', ({ isAccepted, place }) => {
    const onMove = vi.fn(() => isAccepted);
    const { readPlay } = renderBoard({ fen: PROMOTES, onMove });
    drag('b7', 'b8');
    expect(readPlace('b7')).toBe('0px -40px');
    act(() => {
      readPlay().choosePromotion('n');
    });
    expect(onMove.mock.calls).toEqual([['b7b8n']]);
    expect(readPlace('b7')).toBe(place);
  });

  it('goes home when the promotion is cancelled', () => {
    const { readPlay } = renderBoard({ fen: PROMOTES });
    drag('b7', 'b8');
    expect(readPlay().pointer.pendingPromotion).not.toBeNull();
    act(() => {
      readPlay().cancelPromotion();
    });
    expect(readPlay().pointer.pendingPromotion).toBeNull();
    expect(readPlace('b7')).toBe('');
  });
});
