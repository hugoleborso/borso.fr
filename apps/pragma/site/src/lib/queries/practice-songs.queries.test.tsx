// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { BandProvider } from '../band/band-provider.test-utils';
import { listWrites, stubBand, whenBandIsRead } from '../band/band-start.test-utils';
import { failureNoticeOf, readToldRefusals } from '../failure-notice.store';
import type { SavePracticeSongsVariables } from './practice-setlist.core';
import { useSavePracticeSongs } from './practice-songs.queries';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
} from './queries.test-utils';
import { useEntriesOfSetlists } from './setlist-entries.queries';
import { useSetlistsBySession } from './setlists.queries';

const PLAN = {
  ownSetlistId: null,
  addSongIds: ['s1', 's2'],
  removedEntries: [{ setlistId: 'other', entryId: 'entry-9' }],
  unlinkedSetlistIds: ['shared'],
};
const NEW_SETLIST: SavePracticeSongsVariables = {
  id: 'saving-1',
  practiceId: 'practice-1',
  setlistName: 'Practice',
  plan: PLAN,
};

function buildSetlist(id: string, sessionIds: string[]) {
  const sessionPlaces = sessionIds.map((sessionId, position) => ({ sessionId, position }));
  return { id, name: id, status: 'locked', songCount: 0, songIds: [], sessionIds, sessionPlaces };
}

const LISTS = {
  '/api/setlists': {
    setlists: [buildSetlist('other', ['practice-1']), buildSetlist('shared', ['practice-1'])],
  },
  '/api/setlists/entries': {
    entries: [{ id: 'entry-9', setlistId: 'other', songId: 's9', position: 0 }],
  },
};

// @FollowsBlueprint test-query-hook
describe('useSavePracticeSongs', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  async function openPractice(answerWrite: (request: Request) => Promise<Response>) {
    stub = stubBand(LISTS, answerWrite);
    const client = createIsolatedQueryClient();
    const notice = failureNoticeOf(client);
    const { result } = renderHook(
      () => ({
        save: useSavePracticeSongs(),
        setlists: useSetlistsBySession('practice-1').data?.setlists.map(({ id }) => id),
        entries: useEntriesOfSetlists(['saving-1', 'other']).entriesBySetlistId,
      }),
      {
        wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
          <BandProvider isSendingChanges client={client}>
            {children}
          </BandProvider>
        ),
      },
    );
    await whenBandIsRead(client);
    return { result, notice, stub };
  }

  it('shows the songs of the new setlist at once, and sends each step in order', async () => {
    const answer = deferred<Response>();
    const practice = await openPractice(async () => (await answer.promise).clone());
    let saving: Promise<unknown> = Promise.resolve();
    act(() => {
      saving = practice.result.current.save.mutateAsync(NEW_SETLIST);
    });

    await waitFor(() => expect(practice.result.current.setlists).toEqual(['other', 'saving-1']));
    const { entries } = practice.result.current;
    expect(entries['saving-1']).toMatchObject([{ songId: 's1' }, { songId: 's2' }]);
    expect(entries.other).toBeUndefined();

    answer.resolve(jsonResponse({}, 201));
    await act(async () => await saving);
    expect(listWrites(practice.stub)).toEqual([
      'POST /api/setlists',
      'POST /api/setlists/saving-1/entries/batch',
      'DELETE /api/setlists/other/entries/entry-9',
      'DELETE /api/setlists/shared/sessions/practice-1',
    ]);
  });

  it('tells each step the server refuses, and not the first one alone', async () => {
    const practice = await openPractice(async () => jsonResponse({ error: 'not-found' }, 404));
    await act(async () => {
      await expect(practice.result.current.save.mutateAsync(NEW_SETLIST)).rejects.toMatchObject({
        status: 404,
      });
    });
    const steps = listWrites(practice.stub).length;
    await waitFor(() => expect(readToldRefusals()).toHaveLength(steps));
    expect(practice.notice.readFailedChange()).toBeNull();
  });
});
