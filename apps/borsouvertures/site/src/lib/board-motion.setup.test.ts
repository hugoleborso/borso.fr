// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCallOnceLanded } from './board-motion.setup';

const SLIDE_MS = 200;

function placePiece(finished: Promise<unknown>): HTMLElement {
  const piece = document.createElement('div');
  piece.dataset.boardPiece = '';
  Object.assign(piece, { animate: vi.fn(), getAnimations: () => [{ finished }] });
  document.body.replaceChildren(piece);
  return piece;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  document.documentElement.style.setProperty('--motion-board-move', `${SLIDE_MS}ms`);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

// @FollowsBlueprint test-pure-unit
describe('buildCallOnceLanded', () => {
  it('waits for a piece that still slides when the time of a slide is over', async () => {
    const { promise, resolve } = Promise.withResolvers<null>();
    const onLanded = vi.fn();
    buildCallOnceLanded(onLanded)(placePiece(promise));
    await vi.advanceTimersByTimeAsync(SLIDE_MS);
    expect(onLanded).not.toHaveBeenCalled();
    resolve(null);
    await vi.advanceTimersByTimeAsync(0);
    expect(onLanded).toHaveBeenCalledOnce();
  });

  it('calls nothing once its element has left, even while a piece still slides', async () => {
    const { promise, resolve } = Promise.withResolvers<null>();
    const onLanded = vi.fn();
    const stop = buildCallOnceLanded(onLanded)(placePiece(promise));
    await vi.advanceTimersByTimeAsync(SLIDE_MS);
    stop();
    resolve(null);
    await vi.advanceTimersByTimeAsync(0);
    expect(onLanded).not.toHaveBeenCalled();
  });

  it('calls at once when motion is reduced', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const onLanded = vi.fn();
    buildCallOnceLanded(onLanded)(placePiece(new Promise(() => undefined)));
    await vi.advanceTimersByTimeAsync(0);
    expect(onLanded).toHaveBeenCalledOnce();
  });
});
