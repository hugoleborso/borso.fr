import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  flushMicrotasks,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { taskKeys, useCreateTask, useUpdateTask } from './tasks.queries';

const REFUSED_STATUS = 500;
const AMP = { id: 'amp', title: 'Fix the amp', status: 'todo' };

type UpdateTask = ReturnType<typeof useUpdateTask>['mutateAsync'];
type CreateTask = ReturnType<typeof useCreateTask>['mutateAsync'];

function ProbeCreate({ sink }: { readonly sink: (mutate: CreateTask) => void }): null {
  sink(useCreateTask().mutateAsync);
  return null;
}

function ProbeUpdate({ sink }: { readonly sink: (mutate: UpdateTask) => void }): null {
  sink(useUpdateTask().mutateAsync);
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

  it('keeps the identifier of an accepted task when a change sent after it is refused', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(taskKeys.list(), { tasks: [AMP] });
    const statuses = [REFUSED_STATUS, 200].values();
    const created = deferred<Response>();
    const refused = deferred<Response>();
    stub = stubFetch((request) => {
      if (request.method === 'POST') return created.promise;
      return statuses.next().value === REFUSED_STATUS
        ? refused.promise
        : Promise.resolve(jsonResponse({ task: AMP }));
    });
    const createSlot = createMutateSlot<CreateTask>();
    const updateSlot = createMutateSlot<UpdateTask>();
    const tree = mountWithClient(
      queryClient,
      <>
        <ProbeCreate sink={createSlot.sink} />
        <ProbeUpdate sink={updateSlot.sink} />
      </>,
    );
    const update = (change: Parameters<UpdateTask>[0]) => {
      updateSlot
        .read()(change)
        .catch(() => undefined);
    };

    createSlot
      .read()({ title: 'Book the van' })
      .catch(() => undefined);
    update({ id: 'amp', status: 'doing' });
    await flushMicrotasks();
    created.resolve(jsonResponse({ task: { id: 'van', title: 'Book the van' } }, 201));
    await flushMicrotasks();
    update({ id: 'amp', status: 'doing', title: 'Sell the amp' });
    await flushMicrotasks();
    refused.resolve(jsonResponse({ error: 'refused' }, REFUSED_STATUS));
    await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0));

    expect(queryClient.getQueryData(taskKeys.list())).toEqual({
      tasks: [
        { ...AMP, status: 'doing', title: 'Sell the amp' },
        { id: 'van', title: 'Book the van' },
      ],
    });
    tree.unmount();
  });

  it.each([
    ['both are refused', [REFUSED_STATUS, REFUSED_STATUS], 'todo'],
    ['the second alone is refused', [200, REFUSED_STATUS], 'doing'],
    ['the first alone is refused', [REFUSED_STATUS, 200], 'done'],
  ])('ends on the last status the server kept when %s', async (_name, statuses, kept) => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(taskKeys.list(), { tasks: [AMP] });
    const answers = statuses.values();
    stub = stubFetch(async () => jsonResponse({ task: AMP }, answers.next().value));
    const slot = createMutateSlot<UpdateTask>();
    const tree = mountWithClient(queryClient, <ProbeUpdate sink={slot.sink} />);

    slot
      .read()({ id: 'amp', status: 'doing' })
      .catch(() => undefined);
    slot
      .read()({ id: 'amp', status: 'done' })
      .catch(() => undefined);
    await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0));

    expect(queryClient.getQueryData(taskKeys.list())).toEqual({
      tasks: [{ ...AMP, status: kept }],
    });
    tree.unmount();
  });
});
