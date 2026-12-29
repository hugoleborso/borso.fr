import { describe, expect, it } from 'vitest';
import { ApiError } from '../lib/api-error';
import { type ArchivedEditionRead, selectArchivedRaceRead } from './archived-race-read.core';

const READ = { data: {}, isLoadingError: false };
const UNREAD = { data: undefined, isLoadingError: false };
const FAILED = { data: undefined, isLoadingError: true };
const FINISHED: ArchivedEditionRead = {
  data: { edition: { status: 'finished' } },
  isLoadingError: false,
  error: null,
};
const UNREAD_EDITION: ArchivedEditionRead = { ...UNREAD, error: null };

// @FollowsBlueprint test-pure-unit
describe('selectArchivedRaceRead', () => {
  it('sends an unknown race and a race still to finish outside the archives', () => {
    const unknown = { ...FAILED, error: new ApiError(404, null) };
    const live = { ...FINISHED, data: { edition: { status: 'live' } } } as const;
    expect(selectArchivedRaceRead(unknown, [UNREAD])).toBe('outside-archives');
    expect(selectArchivedRaceRead(live, [UNREAD])).toBe('outside-archives');
  });

  it('fails as soon as one part cannot be read', () => {
    const offline = { ...FAILED, error: new Error('offline') };
    expect(selectArchivedRaceRead(offline, [UNREAD, UNREAD])).toBe('failed');
    expect(selectArchivedRaceRead(FINISHED, [UNREAD, FAILED])).toBe('failed');
  });

  it('reads until every part is there', () => {
    expect(selectArchivedRaceRead(UNREAD_EDITION, [READ])).toBe('reading');
    expect(selectArchivedRaceRead(FINISHED, [READ, UNREAD])).toBe('reading');
    expect(selectArchivedRaceRead(FINISHED, [READ, READ])).toBe('read');
  });
});
