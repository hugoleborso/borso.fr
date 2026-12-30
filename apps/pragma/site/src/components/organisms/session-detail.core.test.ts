import { describe, expect, it } from 'vitest';
import { describeSessionDetail } from './session-detail.core';

// @FollowsBlueprint test-pure-unit
describe('describeSessionDetail', () => {
  it.each([
    [true, 'details', true, true, false],
    [true, 'details', false, false, true],
    [true, 'public', false, false, true],
    [true, 'public', true, false, true],
    [true, 'setlist', false, false, true],
    [true, 'tasks', false, false, false],
    [false, 'details', true, false, false],
    [false, 'details', false, false, false],
    [false, 'setlist', false, false, true],
    [false, 'public', false, false, false],
  ] as const)(
    'for a concert %s on %s with the edit asked %s, edits %s and fills the screen %s',
    (isConcert, view, isEditRequested, isEditingConcert, isFillingScreen) => {
      expect(describeSessionDetail({ isConcert, view, isEditRequested })).toEqual({
        isEditingConcert,
        isFillingScreen,
        areConcertActionsShown: isConcert && !isEditingConcert,
      });
    },
  );
});
