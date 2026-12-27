import {
  QueryClient,
  type QueryFilters,
  type QueryKey,
  QueryObserver,
} from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import {
  countConfirmedChanges,
  forgetEtag,
  readFromNow,
  readTaggedUnlessChanged,
} from './confirmed-changes.utils';

const SONGS = ['band', 'songs'];
const TASKS = ['band', 'tasks'];
const ONLY_SONGS: QueryFilters = { predicate: ({ queryKey }) => queryKey[1] === 'songs' };

function openList(queryClient: QueryClient, queryKey: QueryKey, kept?: string) {
  if (kept !== undefined) queryClient.setQueryData(queryKey, kept);
  const answers: ((answer: string) => void)[] = [];
  const read = vi.fn(
    async () => await new Promise<string>((resolve) => void answers.push(resolve)),
  );
  const observer = new QueryObserver(queryClient, { queryKey, queryFn: read, staleTime: Infinity });
  observer.subscribe(() => undefined);
  return { read, answers };
}

// @FollowsBlueprint test-pure-unit
describe('countConfirmedChanges', () => {
  it('counts each confirmed change', () => {
    const confirmed = countConfirmedChanges();
    expect(confirmed.count()).toBe(0);
    confirmed.add();
    confirmed.add();
    expect(confirmed.count()).toBe(2);
  });
});

// @FollowsBlueprint test-pure-unit
describe('forgetEtag', () => {
  it('drops the tag of one list and keeps its rows', () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([...SONGS, 'other'], { etag: 'v2', rows: [] });
    queryClient.setQueryData(SONGS, { etag: 'v1', rows: ['Creep'] });
    forgetEtag(queryClient, SONGS);
    expect(queryClient.getQueryData(SONGS)).toEqual({ etag: null, rows: ['Creep'] });
    expect(queryClient.getQueryData([...SONGS, 'other'])).toEqual({ etag: 'v2', rows: [] });
  });

  it('writes nothing for a list that was never asked for, nor for one never answered', () => {
    const queryClient = new QueryClient();
    forgetEtag(queryClient, SONGS);
    expect(queryClient.getQueryState(SONGS)).toBeUndefined();
    queryClient.getQueryCache().build(queryClient, { queryKey: SONGS });
    forgetEtag(queryClient, SONGS);
    expect(queryClient.getQueryData(SONGS)).toBeUndefined();
  });
});

// @FollowsBlueprint test-pure-unit
describe('readFromNow', () => {
  it.each([
    ['named by key', { queryKey: SONGS, exact: true }],
    ['chosen by a predicate', ONLY_SONGS],
  ])(
    'starts the first read of a list %s again, and drops the older answer',
    async (_name, lists) => {
      const queryClient = new QueryClient();
      const songs = openList(queryClient, SONGS);
      const tasks = openList(queryClient, TASKS);
      const reading = readFromNow(queryClient, lists);
      await vi.waitFor(() => expect(songs.read).toHaveBeenCalledTimes(2));
      songs.answers[0]?.('before the change');
      songs.answers[1]?.('with the change');
      await reading;
      expect(queryClient.getQueryData(SONGS)).toBe('with the change');
      tasks.answers[0]?.('tasks');
      await vi.waitFor(() => expect(queryClient.getQueryData(TASKS)).toBe('tasks'));
      expect(tasks.read).toHaveBeenCalledTimes(1);
    },
  );

  it('reads a list already on the phone again, without taking it off the screen', async () => {
    const queryClient = new QueryClient();
    const songs = openList(queryClient, SONGS, 'kept');
    const cancel = vi.spyOn(
      queryClient.getQueryCache().build(queryClient, { queryKey: SONGS }),
      'cancel',
    );
    const reading = readFromNow(queryClient, { queryKey: SONGS });
    await vi.waitFor(() => expect(songs.read).toHaveBeenCalledTimes(1));
    expect(queryClient.getQueryData(SONGS)).toBe('kept');
    expect(cancel).not.toHaveBeenCalled();
    songs.answers[0]?.('fresh');
    await reading;
    expect(queryClient.getQueryData(SONGS)).toBe('fresh');
  });
});

// @FollowsBlueprint test-pure-unit
describe('readTaggedUnlessChanged', () => {
  const answer = { etag: 'v1', rows: ['Creep'] };

  it('keeps the tag when no change is confirmed meanwhile', async () => {
    const kept = await readTaggedUnlessChanged(countConfirmedChanges(), async () => answer);
    expect(kept).toBe(answer);
  });

  it('drops the tag of a read during which a change was confirmed', async () => {
    const confirmed = countConfirmedChanges();
    const kept = await readTaggedUnlessChanged(confirmed, async () => {
      confirmed.add();
      return answer;
    });
    expect(kept).toEqual({ etag: null, rows: ['Creep'] });
  });
});
