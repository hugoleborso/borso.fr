// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  type SavePracticeSongsVariables,
  selectOwnSetlistId,
  useSavePracticeSongs,
} from './practice-songs.queries';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { setlistKeys } from './setlists.queries';

type Save = ReturnType<typeof useSavePracticeSongs>['mutateAsync'];

function ProbeSave({ sink }: { readonly sink: (save: Save) => void }): null {
  sink(useSavePracticeSongs().mutateAsync);
  return null;
}

const NEW_SETLIST: SavePracticeSongsVariables = {
  id: 'saving-1',
  practiceId: 'practice-1',
  setlistName: 'Practice',
  plan: {
    ownSetlistId: null,
    addSongIds: ['s1', 's2'],
    removedEntries: [{ setlistId: 'other', entryId: 'entry-9' }],
    unlinkedSetlistIds: ['shared'],
  },
};

// @FollowsBlueprint test-query-hook
describe('useSavePracticeSongs', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('shows the songs of the new setlist at once, under the identifiers it sends', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(setlistKeys.bySessionId('practice-1'), {
      setlists: [
        { id: 'shared', name: 'Gala', status: 'locked', songCount: 0, songIds: [], sessionIds: [] },
      ],
    });
    queryClient.setQueryData(setlistKeys.entriesOf('other'), { entries: [{ id: 'entry-9' }] });
    const answer = deferred<Response>();
    stub = stubFetch(() => answer.promise);
    const slot = createMutateSlot<Save>();
    const tree = mountWithClient(queryClient, <ProbeSave sink={slot.sink} />);

    const saving = slot.read()(NEW_SETLIST);
    await flushMicrotasks();

    const ownSetlistId = selectOwnSetlistId(NEW_SETLIST) ?? '';
    expect(queryClient.getQueryData(setlistKeys.entriesOf(ownSetlistId))).toMatchObject({
      entries: [{ songId: 's1' }, { songId: 's2' }],
    });
    expect(queryClient.getQueryData(setlistKeys.entriesOf('other'))).toEqual({ entries: [] });
    expect(queryClient.getQueryData(setlistKeys.bySessionId('practice-1'))).toMatchObject({
      setlists: [{ id: ownSetlistId, name: 'Practice' }],
    });
    answer.resolve(jsonResponse({}, 201));
    await saving;
    tree.unmount();
  });

  it('creates the setlist before it adds songs to it', async () => {
    stub = stubFetch(async () => jsonResponse({}, 201));
    const slot = createMutateSlot<Save>();
    const tree = mountWithClient(createIsolatedQueryClient(), <ProbeSave sink={slot.sink} />);

    await slot.read()(NEW_SETLIST);

    const ownSetlistId = selectOwnSetlistId(NEW_SETLIST) ?? '';
    expect(stub.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      'POST /api/setlists',
      `POST /api/setlists/${ownSetlistId}/entries/batch`,
      'DELETE /api/setlists/other/entries/entry-9',
      'DELETE /api/setlists/shared/sessions/practice-1',
    ]);
    expect(await stub.calls[0]?.json()).toMatchObject({ id: ownSetlistId });
    tree.unmount();
  });

  it('keeps the setlist the practice has, and none when no song is added', () => {
    const { plan } = NEW_SETLIST;
    const own = { ...NEW_SETLIST, plan: { ...plan, ownSetlistId: 'own' } };
    const empty = { ...NEW_SETLIST, plan: { ...plan, addSongIds: [] } };
    expect(selectOwnSetlistId(own)).toBe('own');
    expect(selectOwnSetlistId(empty)).toBeNull();
  });
});
