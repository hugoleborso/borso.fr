// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type BoardPlayOptions, useBoardPlay } from './board-play.hook';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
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
