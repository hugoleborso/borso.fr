// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SeatView } from '@domain/views/seat-view.types';
import { useCardAim } from './card-aim.hook';
import { makeFixtureView } from './game-cache.test-utils';

function viewAt(number: number, change: Partial<SeatView> = {}): SeatView {
  return makeFixtureView({
    phase: 'main',
    turn: { seat: 0, number, hasRolled: true, buildWindow: null },
    ...change,
  });
}

function pressEscape({ isTaken = false } = {}): void {
  const press = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  if (isTaken) press.preventDefault();
  act(() => {
    document.body.dispatchEvent(press);
  });
}

function aimed() {
  const hook = renderHook(({ view }) => useCardAim(view), { initialProps: { view: viewAt(3) } });
  act(() => {
    hook.result.current.aim('place-merchant');
  });
  return hook;
}

// @FollowsBlueprint test-hook-probe
describe('useCardAim', () => {
  afterEach(cleanup);

  it('aims nothing until a card is aimed, then keeps it through the moves of the same turn', () => {
    const { result, rerender } = renderHook(({ view }) => useCardAim(view), {
      initialProps: { view: viewAt(3) },
    });
    expect(result.current.kind).toBeNull();
    pressEscape();
    act(() => {
      result.current.aim('place-merchant');
    });
    expect(result.current.kind).toBe('place-merchant');
    rerender({ view: viewAt(3, { revision: 99 }) });
    expect(result.current.kind).toBe('place-merchant');
  });

  it('ends on Escape and on the cancel control', () => {
    const { result } = aimed();
    pressEscape();
    expect(result.current.kind).toBeNull();
    act(() => {
      result.current.aim('place-merchant');
    });
    act(() => {
      result.current.cancel();
    });
    expect(result.current.kind).toBeNull();
  });

  it('stays through an Escape that a sheet over the board took', () => {
    const { result } = aimed();
    pressEscape({ isTaken: true });
    expect(result.current.kind).toBe('place-merchant');
  });

  it('ends with the turn, and does not come back with a later view of the old one', () => {
    const { result, rerender } = aimed();
    rerender({ view: viewAt(4) });
    expect(result.current.kind).toBeNull();
    rerender({ view: viewAt(3) });
    expect(result.current.kind).toBeNull();
  });

  it('aims again in the next turn', () => {
    const { result, rerender } = aimed();
    rerender({ view: viewAt(4) });
    act(() => {
      result.current.aim('swap-number-tokens');
    });
    expect(result.current.kind).toBe('swap-number-tokens');
  });
});
