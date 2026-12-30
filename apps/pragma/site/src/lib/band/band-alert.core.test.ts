import { describe, expect, it } from 'vitest';
import { isNewlyOverdue, selectLostLists, selectRefusalAlert } from './band-alert.core';

const DAY_MS = 86_400_000;

// @FollowsBlueprint test-pure-unit
describe('selectRefusalAlert', () => {
  const refusal = { request: 'updateSong', status: 409, isRestored: false, isNeverSent: false };

  it('stays silent for a refusal the member who made the change hears at once', () => {
    expect(selectRefusalAlert(refusal)).toBeNull();
  });

  it.each([
    ['refused-after-restart', { isRestored: true }],
    ['refused-after-restart', { isNeverSent: true, status: 408 }],
    ['set-aside', { status: 500 }],
    ['set-aside', { status: 500, isRestored: true }],
  ])('raises %s for %o', (kind, over) => {
    const judged = { ...refusal, ...over };
    expect(selectRefusalAlert(judged)).toEqual({
      kind,
      request: 'updateSong',
      status: judged.status,
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('isNewlyOverdue', () => {
  it('holds once a change waited more than a day', () => {
    const change = { madeAt: 5, isOverdueReported: false };
    expect(isNewlyOverdue(change, DAY_MS + 5)).toBe(false);
    expect(isNewlyOverdue(change, DAY_MS + 6)).toBe(true);
  });

  it('does not hold twice for one change', () => {
    expect(isNewlyOverdue({ madeAt: 5, isOverdueReported: true }, 2 * DAY_MS)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectLostLists', () => {
  it('names the lists that held rows and hold none any more', () => {
    expect(selectLostLists(['songs', 'tasks'], ['tasks', 'bars'])).toEqual(['songs']);
  });
});
