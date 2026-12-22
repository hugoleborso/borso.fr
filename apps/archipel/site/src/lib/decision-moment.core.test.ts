import type { Deadline, PendingDecision, TurnState } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { readDecisionMoment } from './decision-moment.core';
import { makeFixtureView } from './game-cache.test-utils';

const DEBT: PendingDecision = { kind: 'discard', seat: 0, count: 4, cause: 'sabotage' };
const DELAY: Deadline = { kind: 'turn-timer', seat: 0, at: '2026-12-22T10:00:30.000Z' };
const TURN: TurnState = { seat: 1, number: 7, hasRolled: true, buildWindow: null };

function view(change: Partial<SeatView> = {}): SeatView {
  return makeFixtureView({ turn: null, pending: [DEBT], deadlines: [DELAY], ...change });
}

function isSameMoment(before: SeatView, after: SeatView): boolean {
  return readDecisionMoment(before) === readDecisionMoment(after);
}

// @FollowsBlueprint test-pure-unit
describe('readDecisionMoment', () => {
  it('stays the same while other seats play, owe, answer, or change how much is owed', () => {
    const others: Partial<SeatView>[] = [
      { revision: 99 },
      { pending: [{ ...DEBT, count: 3 }] },
      { pending: [{ kind: 'move-blocker', seat: 1, blockers: ['blocker'] }, DEBT] },
      { pending: [DEBT, { ...DEBT, cause: 'seven' }] },
      { deadlines: [{ ...DELAY, seat: 1, at: '2026-12-22T10:00:09.000Z' }, DELAY] },
      { deadlines: [{ kind: 'takeover', seat: 0, at: '2026-12-22T10:00:09.000Z' }, DELAY] },
    ];
    expect(others.map((change) => isSameMoment(view(), view(change)))).toEqual(
      others.map(() => true),
    );
  });

  it('changes with the decision of the seat, its cause or its delay', () => {
    const next: Partial<SeatView>[] = [
      { pending: [] },
      { pending: [{ ...DEBT, cause: 'seven' }] },
      { pending: [{ kind: 'give-cards', seat: 0, to: 1, count: 4 }] },
      { deadlines: [{ ...DELAY, at: '2026-12-22T10:01:00.000Z' }] },
      { deadlines: [] },
    ];
    expect(next.map((change) => isSameMoment(view(), view(change)))).toEqual(next.map(() => false));
  });

  it('keeps a decision whose victims or cities shrink', () => {
    const steal: PendingDecision = { kind: 'steal', seat: 0, victims: [1, 2] };
    const pillage: PendingDecision = { kind: 'choose-pillaged-city', seat: 0, cities: [4, 5] };
    expect([
      isSameMoment(view({ pending: [steal] }), view({ pending: [{ ...steal, victims: [1] }] })),
      isSameMoment(view({ pending: [pillage] }), view({ pending: [{ ...pillage, cities: [4] }] })),
    ]).toEqual([true, true]);
  });

  it('changes with the turn and its build window, and not when a seat passes in the window', () => {
    const inWindow = (seat: number, remaining: readonly number[]) =>
      view({ turn: { ...TURN, buildWindow: { seat, remaining } } });
    expect([
      isSameMoment(view({ turn: TURN }), view({ turn: { ...TURN, number: 8 } })),
      isSameMoment(view({ turn: TURN }), inWindow(2, [2])),
      isSameMoment(inWindow(0, [0, 2]), inWindow(0, [0])),
    ]).toEqual([false, false, true]);
  });
});
