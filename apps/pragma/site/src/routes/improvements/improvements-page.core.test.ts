import { ApiError } from '../../lib/api.client';
import { describe, expect, it } from 'vitest';
import {
  IMPROVEMENT_KINDS,
  IMPROVEMENT_STATUSES,
  DEFAULT_STATUS_FILTER,
  filterByStatus,
  readStatus,
  SAID_WHEN_REFUSAL_KNOWN,
  selectRefusalKey,
  selectImprovementDeletionEffect,
  selectKindBadgeKey,
  selectKindLabelKey,
  selectStatusLabelKey,
} from './improvements-page.core';

// @FollowsBlueprint test-pure-unit
describe('selectStatusLabelKey', () => {
  it('names one catalogue key per status', () => {
    const keys = IMPROVEMENT_STATUSES.map(selectStatusLabelKey);
    expect(new Set(keys).size).toBe(IMPROVEMENT_STATUSES.length);
    expect(selectStatusLabelKey('idea')).toBe('improvements.statusIdea');
  });
});

describe('selectKindLabelKey', () => {
  it('names one catalogue key per kind', () => {
    expect(IMPROVEMENT_KINDS.map(selectKindLabelKey)).toEqual([
      'improvements.kindIdea',
      'improvements.kindBug',
    ]);
  });
});

describe('selectKindBadgeKey', () => {
  it('marks a bug report and leaves an idea unmarked', () => {
    expect(selectKindBadgeKey('bug')).toBe('improvements.kindBug');
    expect(selectKindBadgeKey('idea')).toBeNull();
  });
});

describe('filterByStatus', () => {
  const rows = [{ status: 'idea' }, { status: 'shipped' }, { status: 'idea' }];
  const mixedRows = [
    { status: 'idea' },
    { status: 'planned' },
    { status: 'building' },
    { status: 'shipped' },
    { status: 'declined' },
  ];

  it('opens on the rows still to do', () => {
    expect(DEFAULT_STATUS_FILTER).toBe('open');
  });

  it('hides shipped and declined rows from the open filter', () => {
    expect(filterByStatus(mixedRows, 'open')).toEqual([
      { status: 'idea' },
      { status: 'planned' },
      { status: 'building' },
    ]);
  });

  it('keeps every row when nothing is filtered', () => {
    expect(filterByStatus(rows, 'all')).toHaveLength(3);
  });

  it('keeps only the rows in the asked status', () => {
    expect(filterByStatus(rows, 'shipped')).toEqual([{ status: 'shipped' }]);
  });

  it('answers a new array, so the cached list is never sorted in place', () => {
    expect(filterByStatus(rows, 'all')).not.toBe(rows);
  });
});

describe('selectImprovementDeletionEffect', () => {
  it('empties the form when the deleted row is the one being edited', () => {
    expect(selectImprovementDeletionEffect('a', 'a')).toBe('clear-form');
  });

  it('leaves the form alone otherwise', () => {
    expect(selectImprovementDeletionEffect('a', 'b')).toBe('keep-form');
    expect(selectImprovementDeletionEffect(null, 'b')).toBe('keep-form');
  });
});

describe('readStatus', () => {
  it('answers the status itself when the value is one the backlog declares', () => {
    for (const status of IMPROVEMENT_STATUSES) {
      expect(readStatus(status)).toBe(status);
    }
  });

  it('falls back to an idea for a value the backlog does not know', () => {
    expect(readStatus('wontfix')).toBe('idea');
  });
});

describe('selectRefusalKey', () => {
  it.each([
    [400, 'improvements.errorRefused'],
    [404, 'improvements.errorGone'],
  ])('says what a %i means in the page', (status, key) => {
    const refusal = new ApiError(status, 'improvement', null);
    expect(selectRefusalKey(refusal)).toBe(key);
    expect(SAID_WHEN_REFUSAL_KNOWN.isSaidByScreen(refusal)).toBe(true);
  });

  it.each([null, new Error('offline'), new ApiError(422, 'improvement 422', null)])(
    'leaves %s to the notice',
    (error) => {
      expect(selectRefusalKey(error)).toBeNull();
      expect(SAID_WHEN_REFUSAL_KNOWN.isSaidByScreen(error)).toBe(false);
    },
  );
});
