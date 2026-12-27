// @vitest-environment jsdom
import type { AbsenceSummary } from '@domain/views/live-message.types';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useAbsencePanel } from './absence-panel.hook';

interface Seat {
  readonly current: AbsenceSummary | null;
  readonly isAway: boolean;
}

const HERE: Seat = { current: null, isAway: false };

function summarise(turns: number): AbsenceSummary {
  return {
    reason: 'turn-timer',
    turns,
    dice: [2, 6],
    received: { wood: turns },
    stolen: {},
    built: [],
    points: { before: 2, after: 2 },
  };
}

const ONE_TURN = summarise(1);

function openPanel(first: Seat) {
  return renderHook(({ current, isAway }: Seat) => useAbsencePanel(current, isAway), {
    initialProps: first,
  });
}

// @FollowsBlueprint test-hook-probe
describe('useAbsencePanel', () => {
  afterEach(cleanup);

  it('stays closed while nobody played for the seat', () => {
    const { result } = openPanel(HERE);
    expect(result.current).toMatchObject({ isOpen: false, summary: null });
  });

  it('opens while a robot holds the seat, even with nothing known', () => {
    const { result, rerender } = openPanel({ current: null, isAway: true });
    expect(result.current).toMatchObject({ isOpen: true, summary: null });
    rerender({ current: ONE_TURN, isAway: true });
    expect(result.current).toMatchObject({ isOpen: true, summary: ONE_TURN });
  });

  it('keeps the latest summary once the seat came back by itself, until it is answered', () => {
    const { result, rerender } = openPanel({ current: ONE_TURN, isAway: true });
    const later = summarise(2);
    rerender({ current: later, isAway: true });
    rerender(HERE);
    expect(result.current).toMatchObject({ isOpen: true, summary: later });
    act(() => result.current.answer());
    expect(result.current).toMatchObject({ isOpen: false, summary: null });
  });

  it('keeps the summary through a view that no longer tells it', () => {
    const { result, rerender } = openPanel({ current: ONE_TURN, isAway: true });
    rerender({ current: null, isAway: true });
    rerender(HERE);
    expect(result.current).toMatchObject({ isOpen: true, summary: ONE_TURN });
  });

  it('stays closed for a summary left over once the seat is back', () => {
    const { result } = openPanel({ current: ONE_TURN, isAway: false });
    expect(result.current).toMatchObject({ isOpen: false, summary: null });
  });

  it('keeps a summary told after a press that did not bring the seat back', () => {
    const { result, rerender } = openPanel({ current: ONE_TURN, isAway: true });
    act(() => result.current.answer());
    const later = summarise(3);
    rerender({ current: later, isAway: true });
    rerender(HERE);
    expect(result.current).toMatchObject({ isOpen: true, summary: later });
    act(() => result.current.answer());
    expect(result.current).toMatchObject({ isOpen: false, summary: null });
  });

  it('closes with the return of the seat once answered, and opens again for a new absence', () => {
    const { result, rerender } = openPanel({ current: ONE_TURN, isAway: true });
    act(() => result.current.answer());
    expect(result.current.isOpen).toBe(true);
    rerender(HERE);
    expect(result.current).toMatchObject({ isOpen: false, summary: null });
    rerender({ current: ONE_TURN, isAway: true });
    rerender(HERE);
    expect(result.current).toMatchObject({ isOpen: true, summary: ONE_TURN });
  });
});
