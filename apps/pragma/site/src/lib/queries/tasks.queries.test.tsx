import { afterEach, describe, expect, it } from 'vitest';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { taskKeys, useCreateTask } from './tasks.queries';

type CreateTask = ReturnType<typeof useCreateTask>['mutateAsync'];

function ProbeCreate({ sink }: { readonly sink: (mutate: CreateTask) => void }): null {
  sink(useCreateTask().mutateAsync);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('tasks mutations — a refusal beside a later write', () => {
  let stub: ReturnType<typeof stubFetch> | null = null;
  afterEach(() => stub?.restore());

  it('takes back the refused task and keeps the one added after it', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(taskKeys.list(), { tasks: [] });
    const answers = [deferred<Response>(), deferred<Response>()];
    const waiting = answers.values();
    stub = stubFetch(() => waiting.next().value?.promise ?? Promise.reject(new Error('no answer')));
    const slot = createMutateSlot<CreateTask>();
    const tree = mountWithClient(queryClient, <ProbeCreate sink={slot.sink} />);

    slot
      .read()({ title: 'Fix the amp' })
      .catch(() => undefined);
    slot
      .read()({ title: 'Book the van' })
      .catch(() => undefined);
    await flushMicrotasks();
    answers[0]?.resolve(jsonResponse({ error: 'refused' }, 500));
    await flushMicrotasks();
    answers[1]?.resolve(jsonResponse({ task: { id: 'van', title: 'Book the van' } }, 201));
    await flushMicrotasks();

    expect(queryClient.getQueryData(taskKeys.list())).toEqual({
      tasks: [{ id: 'van', title: 'Book the van' }],
    });
    tree.unmount();
  });
});
