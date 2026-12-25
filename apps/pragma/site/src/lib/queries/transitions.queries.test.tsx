// @vitest-environment jsdom
import type { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { transitionKeys, useSaveTransitionComment } from './transitions.queries';

const OTHER_PAIR = { songAId: 'song-b', songBId: 'song-a', comment: 'The other way' };

function readNotes(queryClient: QueryClient): readonly string[] | undefined {
  return queryClient
    .getQueryData<{ comments: { comment: string }[] }>(transitionKeys.list())
    ?.comments.map(({ comment }) => comment);
}

interface ProbeProps<Mutate> {
  sink: (mutate: Mutate) => void;
}
function ProbeSave({
  sink,
}: ProbeProps<ReturnType<typeof useSaveTransitionComment>['mutateAsync']>): null {
  sink(useSaveTransitionComment().mutateAsync);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('transitions mutation — optimistic update', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  beforeEach(() => {
    stub = null;
  });
  afterEach(() => {
    stub?.restore();
  });

  it('useSaveTransitionComment commits the comment into the list instantly', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(transitionKeys.list(), { comments: [OTHER_PAIR] });
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useSaveTransitionComment>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeSave sink={slot.sink} />);
    const send = slot.read();

    send({ a: 'song-a', b: 'song-b', comment: 'Tight key change here' }).catch(() => undefined);
    await flushMicrotasks();
    expect(readNotes(queryClient)).toEqual(['The other way', 'Tight key change here']);

    pending.resolve(
      jsonResponse({ songAId: 'song-a', songBId: 'song-b', comment: 'Tight key change here' }),
    );
    await flushMicrotasks();
    tree.unmount();
  });

  it('useSaveTransitionComment leaves the list as it was on 500', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(transitionKeys.list(), { comments: [OTHER_PAIR] });
    const pending = deferred<Response>();
    stub = stubFetch(() => pending.promise);

    const slot = createMutateSlot<ReturnType<typeof useSaveTransitionComment>['mutateAsync']>();
    const tree = mountWithClient(queryClient, <ProbeSave sink={slot.sink} />);
    const send = slot.read();

    send({ a: 'song-a', b: 'song-b', comment: 'Will fail' }).catch(() => undefined);
    await flushMicrotasks();
    pending.resolve(jsonResponse({ error: 'boom' }, 500));
    await flushMicrotasks();
    expect(readNotes(queryClient)).toEqual(['The other way']);
    tree.unmount();
  });
});
