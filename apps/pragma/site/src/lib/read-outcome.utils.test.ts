import { describe, expect, it } from 'vitest';
import { selectReadOutcome } from './read-outcome.utils';

const READ = { data: { songs: [] }, isLoading: false, errorUpdateCount: 0 };
const NOBODY = { data: null, isLoading: false, errorUpdateCount: 0 };
const LOADING = { data: undefined, isLoading: true, errorUpdateCount: 0 };
const UNREAD = { data: undefined, isLoading: false, errorUpdateCount: 0 };
const RETRIED = { data: undefined, isLoading: true, errorUpdateCount: 1 };
const REFRESHING = { data: { songs: [] }, isLoading: true, errorUpdateCount: 0 };

// @FollowsBlueprint test-pure-unit
describe('selectReadOutcome', () => {
  it.each([
    ['every read has an answer, even an empty one', [READ, NOBODY, REFRESHING], 'read'],
    ['nothing had to be read', [], 'read'],
    ['one read is still on its way', [READ, UNREAD, LOADING], 'loading'],
    ['one read is tried again after a failure', [READ, RETRIED], 'unread'],
    ['one read is paused offline or failed', [READ, UNREAD], 'unread'],
  ] as const)('when %s', (_case, reads, outcome) => {
    expect(selectReadOutcome(reads)).toBe(outcome);
  });
});
