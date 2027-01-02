import { describe, expect, it } from 'vitest';
import {
  buildCorrectedFinishedAt,
  countRunnerLoopFinishes,
  dropDraftMadeOverAnotherTime,
  keepLaterDraft,
  selectPunchTone,
  selectSeenTime,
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

describe('keepLaterDraft', () => {
  const seenFinishedAt = '2026-06-13T04:42:00.000Z';
  const saved = '2026-06-13T04:41:00.000Z';

  it('keeps a time typed during the save, now made over the time just saved', () => {
    expect(keepLaterDraft({ time: '06:40', seenFinishedAt }, '06:41', saved)).toEqual({
      time: '06:40',
      seenFinishedAt: saved,
    });
  });

  it('keeps nothing once the time shown is the one saved', () => {
    expect(keepLaterDraft({ time: '06:41', seenFinishedAt }, '06:41', saved)).toBeNull();
    expect(keepLaterDraft(null, '06:41', saved)).toBeNull();
  });
});

describe('dropDraftMadeOverAnotherTime', () => {
  const draft = { time: '06:40', seenFinishedAt: '2026-06-13T04:42:00.000Z' };

  it('drops the time typed over one that somebody else changed, and keeps it after any other failure', () => {
    expect(dropDraftMadeOverAnotherTime(draft, true)).toBeNull();
    expect(dropDraftMadeOverAnotherTime(draft, false)).toBe(draft);
  });
});

describe('selectSeenTime', () => {
  const shown = '2026-06-13T04:42:00.000Z';
  const sent = '2026-06-13T04:41:00.000Z';
  const draft = { time: '06:40', seenFinishedAt: shown };

  it('says the time stored while nothing is typed', () => {
    expect(selectSeenTime(null, shown, null)).toBe(shown);
  });

  it('says the time sent once it is the one stored, even when its answer was lost', () => {
    expect(selectSeenTime(draft, sent, sent)).toBe(sent);
  });

  it('says the time on screen when typing began once somebody else changed it', () => {
    expect(selectSeenTime(draft, '2026-06-13T04:39:00.000Z', sent)).toBe(shown);
  });
});
