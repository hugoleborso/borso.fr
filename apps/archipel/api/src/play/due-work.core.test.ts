import type { Deadline, GameState } from '@domain/game-state.types';
import { MOMENT, changeSeat, makeMainPhase } from '@domain/rules/game-fixture.test-utils';
import { describe, expect, it } from 'vitest';
import { selectDueEvent } from './due-work.core';

const NOW = new Date(MOMENT);
const EARLIER = '2026-12-20T09:59:00.000Z';
const EARLIEST = '2026-12-20T09:58:00.000Z';
const LATER = '2026-12-20T10:00:00.001Z';

function withDeadlines(deadlines: readonly Deadline[], state = makeMainPhase()): GameState {
  return { ...state, deadlines };
}

// @FollowsBlueprint test-pure-unit
describe('selectDueEvent', () => {
  it('closes a build window whose deadline is due, including one due this very moment', () => {
    expect(
      selectDueEvent(withDeadlines([{ kind: 'build-window', seat: 2, at: MOMENT }]), NOW),
    ).toStrictEqual({ type: 'build-window-closed', seat: 2 });
  });

  it('takes over a seat whose turn timer ran out', () => {
    expect(
      selectDueEvent(withDeadlines([{ kind: 'turn-timer', seat: 1, at: EARLIER }]), NOW),
    ).toStrictEqual({ type: 'seat-taken-over', seat: 1, reason: 'turn-timer' });
  });

  it('skips a turn timer for a seat already taken over', () => {
    const takenOver = changeSeat(makeMainPhase(), 1, {
      controller: { kind: 'taken-over', reason: 'absent', since: EARLIER },
    });
    expect(
      selectDueEvent(withDeadlines([{ kind: 'turn-timer', seat: 1, at: EARLIER }], takenOver), NOW),
    ).toBeNull();
  });

  it('leaves the deadlines of later slices and the future alone', () => {
    expect(
      selectDueEvent(
        withDeadlines([
          { kind: 'rush-roll', at: EARLIER },
          { kind: 'build-window', seat: 0, at: LATER },
        ]),
        NOW,
      ),
    ).toBeNull();
  });

  it('fires the earliest due deadline first', () => {
    expect(
      selectDueEvent(
        withDeadlines([
          { kind: 'build-window', seat: 0, at: EARLIER },
          { kind: 'turn-timer', seat: 3, at: EARLIEST },
        ]),
        NOW,
      ),
    ).toStrictEqual({ type: 'seat-taken-over', seat: 3, reason: 'turn-timer' });
  });

  it('moves past a skipped deadline to the next due one', () => {
    const takenOver = changeSeat(makeMainPhase(), 3, {
      controller: { kind: 'taken-over', reason: 'absent', since: EARLIEST },
    });
    expect(
      selectDueEvent(
        withDeadlines(
          [
            { kind: 'build-window', seat: 0, at: EARLIER },
            { kind: 'turn-timer', seat: 3, at: EARLIEST },
          ],
          takenOver,
        ),
        NOW,
      ),
    ).toStrictEqual({ type: 'build-window-closed', seat: 0 });
  });
});
