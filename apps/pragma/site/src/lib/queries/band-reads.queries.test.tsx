// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reportStreaksReadFailed } from '../../observability/error-reporting.adapter';
import '../../observability/error-reporting.setup';
import { ApiError } from '../api.client';
import { bandListKey, type KeptList } from '../band/band-lists.core';
import { BandProvider } from '../band/band-provider.test-utils';
import { seedBandList, whenBandStarted } from '../band/band-start.test-utils';
import { EMPTY_BAND_ANSWERS } from '../band/fake-band-server.test-utils';
import { isRecordGone } from '../missing-record.utils';
import { selectReadOutcome } from '../read-outcome.utils';
import { useInstrumentsList } from './instruments.queries';
import { useAddCalendarFeed, useSignedInMember } from './me.queries';
import { useMemberInstruments, useMembersList } from './members.queries';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './queries.test-utils';
import { useSong, useSongsList } from './songs.queries';
import { useStreaks } from './streaks.queries';
import { useStudiesOverview } from './studies.queries';

vi.mock('../../observability/error-reporting.adapter', () => ({
  startErrorReporting: vi.fn(),
  recordTakeBreadcrumb: vi.fn(),
  reportBandAlert: vi.fn(),
  reportChangeStorageFailed: vi.fn(),
  reportEntryNoteSaveFailed: vi.fn(),
  reportReadBatchFailed: vi.fn(),
  reportSetlistBatchAddFailed: vi.fn(),
  reportStreaksReadFailed: vi.fn(),
  reportTakeQueueWriteFailed: vi.fn(),
  reportTakeUploadFailed: vi.fn(),
}));

const PROFILE = { memberId: 'member-1', firstName: 'Ada', calendarFeeds: [] };

// @FollowsBlueprint test-query-hook
describe('what a screen reads of the band', () => {
  let stub: FetchStub;
  let answers: Record<string, object>;
  let client = createIsolatedQueryClient();

  beforeEach(() => {
    answers = { ...EMPTY_BAND_ANSWERS, '/api/songs': { songs: [] }, '/api/me': PROFILE };
    client = createIsolatedQueryClient();
    stub = stubFetch((request) => {
      const body = answers[new URL(request.url).pathname];
      return Promise.resolve(
        body === undefined ? jsonResponse({ error: 'refused' }, 403) : jsonResponse(body),
      );
    });
  });

  afterEach(() => {
    cleanup();
    stub.restore();
    vi.clearAllMocks();
  });

  async function read<Read>(useRead: () => Read) {
    const { result } = renderHook(useRead, {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <BandProvider client={client}>{children}</BandProvider>
      ),
    });
    await whenBandStarted();
    return result;
  }

  it('lists the songs from the newest to the oldest, as the server does', async () => {
    answers['/api/songs'] = {
      songs: [
        { id: 'a', createdAt: '2026-10-01T00:00:00.000Z' },
        { id: 'b', createdAt: '2026-12-01T00:00:00.000Z' },
        { id: 'c', createdAt: '2026-11-01T00:00:00.000Z' },
      ],
    };
    const songs = await read(useSongsList);
    await waitFor(() =>
      expect(songs.current.data?.songs.map(({ id }) => id)).toEqual(['b', 'c', 'a']),
    );
  });

  it('lists the instruments by their place, then by their name', async () => {
    answers['/api/instruments'] = {
      instruments: [
        { id: 'z', name: 'Voice', position: 2 },
        { id: 'y', name: 'Épinette', position: 1 },
        { id: 'x', name: 'Flute', position: 1 },
      ],
    };
    const instruments = await read(useInstrumentsList);
    await waitFor(() =>
      expect(instruments.current.data?.instruments.map(({ id }) => id)).toEqual(['y', 'x', 'z']),
    );
  });

  it('lists the members by their first name, accents and case aside', async () => {
    answers['/api/members'] = {
      members: ['Zoé', 'élise', 'Fanny', 'Ada'].map((firstName) => ({ id: firstName, firstName })),
    };
    const members = await read(useMembersList);
    await waitFor(() =>
      expect(members.current.data?.members.map(({ id }) => id)).toEqual([
        'Ada',
        'élise',
        'Fanny',
        'Zoé',
      ]),
    );
  });

  it('gives the instruments of one member', async () => {
    answers['/api/members/instruments'] = {
      memberInstruments: [
        { memberId: 'member-1', instrumentId: 'bass' },
        { memberId: 'member-2', instrumentId: 'drums' },
      ],
    };
    const played = await read(() => useMemberInstruments('member-1'));
    await waitFor(() => expect(played.current.data).toEqual({ instrumentIds: ['bass'] }));
  });

  it('gives the one row of the profile, the flames and the studies', async () => {
    answers['/api/streaks'] = { today: '2026-12-25' };
    answers['/api/studies/overview'] = { today: '2026-12-25', queue: [] };
    const reads = await read(() => ({
      member: useSignedInMember().data,
      streaks: useStreaks().data,
      studies: useStudiesOverview().data,
    }));
    await waitFor(() => {
      expect(reads.current.member).toMatchObject(PROFILE);
      expect(reads.current.streaks).toMatchObject({ today: '2026-12-25' });
      expect(reads.current.studies).toMatchObject({ queue: [] });
    });
  });

  it('tells a song that is gone from a catalogue nobody could read', async () => {
    const song = await read(() => useSong('song-1'));
    await waitFor(() => expect(isRecordGone(song.current.error)).toBe(true));
    expect(selectReadOutcome([song.current])).toBe('unread');
    cleanup();
    delete answers['/api/songs'];
    client = createIsolatedQueryClient();
    const unread = await read(() => useSong('song-1'));
    await waitFor(() => expect(selectReadOutcome([unread.current])).toBe('unread'));
    expect(unread.current.error).toBeInstanceOf(ApiError);
    expect(isRecordGone(unread.current.error)).toBe(false);
  });

  it('reports the flames that could not be read', async () => {
    delete answers['/api/streaks'];
    const reported = vi.mocked(reportStreaksReadFailed);
    const { queryClient: appQueryClient } = await import('../query-client.setup');
    client = appQueryClient;
    const streaks = await read(useStreaks);
    await waitFor(() => expect(streaks.current.error).toBeInstanceOf(ApiError));
    expect(reported).toHaveBeenCalledOnce();
    cleanup();
    appQueryClient.clear();
  });

  it('puts the calendar the server answered in the profile, and reads that list whole next time', async () => {
    seedBandList(client, 'me', [PROFILE]);
    const feed = { id: 'feed-1', label: 'home' };
    const profile = await read(() => ({ member: useSignedInMember(), add: useAddCalendarFeed() }));
    await waitFor(() => expect(client.isFetching()).toBe(0));
    answers['/api/me/calendar-feeds'] = { calendarFeeds: [feed] };
    await act(async () => {
      await profile.current.add.mutateAsync({ address: 'https://calendar.example/basic.ics' });
    });
    await waitFor(() => expect(profile.current.member.data?.calendarFeeds).toEqual([feed]));
    expect(client.getQueryData<KeptList<object>>(bandListKey('me'))?.etag).toBeNull();
  });
});
