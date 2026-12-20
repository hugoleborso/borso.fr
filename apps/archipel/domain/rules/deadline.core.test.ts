import { describe, expect, it } from 'vitest';
import {
  addSeconds,
  BUILD_WINDOW_SECONDS,
  clearBuildWindowDeadline,
  scheduleBuildWindow,
  scheduleTurnTimer,
} from './deadline.core';
import { makeLobby, MOMENT } from './game-fixture.test-utils';

// @FollowsBlueprint test-pure-unit
describe('deadlines', () => {
  it('add whole seconds to an ISO moment', () => {
    expect(addSeconds(MOMENT, 90)).toBe('2026-12-20T10:01:30.000Z');
  });

  it('set no turn timer when the table plays without one', () => {
    expect(scheduleTurnTimer(makeLobby(), 0, MOMENT).deadlines).toEqual([]);
  });

  it('replace the running turn timer with one for the new seat', () => {
    const timed = scheduleTurnTimer(makeLobby({ turnTimerSeconds: 60 }), 0, MOMENT);
    const next = scheduleTurnTimer(
      { ...timed, deadlines: [...timed.deadlines, { kind: 'bot-due', seat: 2, at: MOMENT }] },
      1,
      '2026-12-20T10:00:30.000Z',
    );
    expect(next.deadlines).toEqual([
      { kind: 'bot-due', seat: 2, at: MOMENT },
      { kind: 'turn-timer', seat: 1, at: '2026-12-20T10:01:30.000Z' },
    ]);
  });

  it('open a build window that stops the turn timer, and close it again', () => {
    const timed = scheduleTurnTimer(makeLobby({ turnTimerSeconds: 60 }), 0, MOMENT);
    const withOther = {
      ...timed,
      deadlines: [...timed.deadlines, { kind: 'bot-due' as const, seat: 2, at: MOMENT }],
    };
    const window = scheduleBuildWindow(withOther, 0, MOMENT);
    expect(window.deadlines).toEqual([
      { kind: 'bot-due', seat: 2, at: MOMENT },
      { kind: 'build-window', seat: 0, at: addSeconds(MOMENT, BUILD_WINDOW_SECONDS) },
    ]);
    expect(scheduleBuildWindow(window, 0, MOMENT).deadlines).toHaveLength(2);
    expect(clearBuildWindowDeadline(window).deadlines).toEqual([
      { kind: 'bot-due', seat: 2, at: MOMENT },
    ]);
  });
});
