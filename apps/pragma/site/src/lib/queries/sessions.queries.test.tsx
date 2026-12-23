// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { readChosenId } from './chosen-identifier.store';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { sessionKeys, useCreateSession } from './sessions.queries';
import { setlistKeys } from './setlists.queries';

type CreateSession = ReturnType<typeof useCreateSession>['mutateAsync'];

function ProbeCreate({ sink }: { readonly sink: (create: CreateSession) => void }): null {
  sink(useCreateSession().mutateAsync);
  return null;
}

const openStubs: ReturnType<typeof stubFetch>[] = [];

afterEach(() => {
  for (const stub of openStubs.splice(0)) stub.restore();
});

// @FollowsBlueprint test-query-hook
describe('useCreateSession', () => {
  it('opens a new session with no setlist at once, and forgets both when it is refused', async () => {
    const queryClient = createIsolatedQueryClient();
    const answer = deferred<Response>();
    openStubs.push(stubFetch(() => answer.promise));
    const slot = createMutateSlot<CreateSession>();
    const tree = mountWithClient(queryClient, <ProbeCreate sink={slot.sink} />);

    const practice = { kind: 'practice', date: '2026-12-24T18:00:00.000Z' } as const;
    const newId = readChosenId(practice);
    const creation = slot
      .read()(practice)
      .catch(() => null);
    await flushMicrotasks();
    expect(queryClient.getQueryData(sessionKeys.byId(newId))).toMatchObject({
      session: { id: newId },
    });
    expect(queryClient.getQueryData(setlistKeys.bySessionId(newId))).toEqual({ setlists: [] });

    answer.resolve(jsonResponse({ error: 'boom' }, 500));
    await creation;
    expect(queryClient.getQueryData(sessionKeys.byId(newId))).toBeUndefined();
    expect(queryClient.getQueryData(setlistKeys.bySessionId(newId))).toBeUndefined();
    tree.unmount();
  });
});
