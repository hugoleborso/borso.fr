import { describe, expect, it } from 'vitest';
import {
  buildCorrectedFinishedAt,
  countRunnerLoopFinishes,
  isCorrectionHeldBack,
  selectPunchTone,
  selectToggledRunner,
} from './correction-panel.core';

// @FollowsBlueprint test-pure-unit
describe('selectToggledRunner', () => {
  it('opens a runner when nothing is open', () => {
    expect(selectToggledRunner(null, 'alice')).toBe('alice');
  });

  it('closes the runner that is already open', () => {
    expect(selectToggledRunner('alice', 'alice')).toBeNull();
  });

  it('moves the open row to another runner', () => {
    expect(selectToggledRunner('alice', 'bob')).toBe('bob');
  });
});

describe('selectPunchTone', () => {
  it('reads a live punch as still counting', () => {
    expect(selectPunchTone(null)).toBe('in-race');
  });

  it('reads a cancelled punch as out', () => {
    expect(selectPunchTone('2026-06-13T05:10:00.000Z')).toBe('out');
  });
});

// @FollowsBlueprint test-pure-unit
describe('buildCorrectedFinishedAt', () => {
  const original = new Date(2026, 8, 19, 7, 52, 31).toISOString();

  it('keeps the day of the punch and sets the typed time, to the minute', () => {
    expect(buildCorrectedFinishedAt(original, '07:48')).toBe(
      new Date(2026, 8, 19, 7, 48, 0).toISOString(),
    );
    expect(buildCorrectedFinishedAt(original, '23:59')).toBe(
      new Date(2026, 8, 19, 23, 59, 0).toISOString(),
    );
  });

  it('refuses a time that is not a time of day', () => {
    for (const typed of ['', '7:48', '24:00', '07:60', '07:48:10', 'midi']) {
      expect(buildCorrectedFinishedAt(original, typed)).toBeNull();
    }
  });
});

describe('countRunnerLoopFinishes', () => {
  it('counts the loops one runner finished out of the edition-wide list', () => {
    const loopFinishes = [{ runnerSlug: 'alice' }, { runnerSlug: 'bob' }, { runnerSlug: 'alice' }];
    expect(countRunnerLoopFinishes(loopFinishes, 'alice')).toBe(2);
    expect(countRunnerLoopFinishes(loopFinishes, 'carol')).toBe(0);
  });
});

describe('isCorrectionHeldBack', () => {
  it.each([
    [false, '2026-06-13T05:10:00.000Z', false],
    [true, '2026-06-13T05:10:00.000Z', true],
    [false, null, true],
  ])('with a send leaving %s and the time %s, answers %s', (isSending, corrected, answer) => {
    expect(isCorrectionHeldBack(isSending, corrected)).toBe(answer);
  });
});
