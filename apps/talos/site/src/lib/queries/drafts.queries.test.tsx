import { afterEach, describe, expect, it } from 'vitest';
import { draftKeys, useChangeDraftStatus, useDeleteDraft } from './drafts.queries';
import {
  createIsolatedQueryClient,
  flushUntil,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { todayKeys, useToday } from './today.queries';

const REFUSED_STATUS = 500;

type DeleteDraft = ReturnType<typeof useDeleteDraft>['mutate'];

function ProbeDelete({ sink }: { readonly sink: (mutate: DeleteDraft) => void }): null {
  sink(useDeleteDraft().mutate);
  return null;
}

async function deleteTwoDraftsRefusingTheFirst() {
  const queryClient = createIsolatedQueryClient();
  queryClient.setQueryData(draftKeys.list(), {
    items: [
      { slug: 'first', status: 'pret' },
      { slug: 'second', status: 'pret' },
    ],
  });
  queryClient.setQueryData(todayKeys.overview(), { readyDraftCount: 2 });
  const stub = stubFetch(async (request) =>
    request.url.endsWith('first')
      ? jsonResponse({ error: 'refused' }, REFUSED_STATUS)
      : jsonResponse({ slug: 'second' }),
  );
  const published: DeleteDraft[] = [];
  const tree = mountWithClient(
    queryClient,
    <ProbeDelete sink={(mutate) => published.push(mutate)} />,
  );
  published[0]?.({ slug: 'first' });
  published[0]?.({ slug: 'second' });
  await flushUntil(() => stub.calls.length === 2 && queryClient.isMutating() === 0);
  tree.unmount();
  return { queryClient, restore: stub.restore };
}

// @FollowsBlueprint test-query-hook
describe('useDeleteDraft — a refusal beside a later write', () => {
  let restore: (() => void) | null = null;
  afterEach(() => restore?.());

  it('puts back the refused draft and keeps the one deleted after it out', async () => {
    const sent = await deleteTwoDraftsRefusingTheFirst();
    restore = sent.restore;

    expect(sent.queryClient.getQueryData(draftKeys.list())).toEqual({
      items: [{ slug: 'first', status: 'pret' }],
    });
  });

  it('counts the refused draft again and not the one deleted after it', async () => {
    const sent = await deleteTwoDraftsRefusingTheFirst();
    restore = sent.restore;

    expect(sent.queryClient.getQueryData(todayKeys.overview())).toEqual({ readyDraftCount: 1 });
  });
});

type ChangeStatus = ReturnType<typeof useChangeDraftStatus>['mutate'];

function ProbeChange({ sink }: { readonly sink: (mutate: ChangeStatus) => void }): null {
  sink(useChangeDraftStatus().mutate);
  return null;
}

// @FollowsBlueprint test-query-hook
describe('useChangeDraftStatus — two refusals in a row', () => {
  it('leaves the count at zero when it started there', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(todayKeys.overview(), { readyDraftCount: 0 });
    const stub = stubFetch(async () => jsonResponse({ error: 'refused' }, REFUSED_STATUS));
    const published: ChangeStatus[] = [];
    const tree = mountWithClient(
      queryClient,
      <ProbeChange sink={(mutate) => published.push(mutate)} />,
    );

    published[0]?.({ slug: 'first', status: 'pret' });
    published[0]?.({ slug: 'first', status: 'envoye' });
    await flushUntil(() => stub.calls.length === 2 && queryClient.isMutating() === 0);

    expect(queryClient.getQueryData(todayKeys.overview())).toEqual({ readyDraftCount: 0 });
    tree.unmount();
    stub.restore();
  });
});

function ProbeToday(): null {
  useToday();
  return null;
}

// @FollowsBlueprint test-query-hook
describe('a draft deleted while its new status waits', () => {
  it('ends on the count of the server when the status is refused', async () => {
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(draftKeys.list(), { items: [{ slug: 'first', status: 'envoye' }] });
    queryClient.setQueryData(todayKeys.overview(), { readyDraftCount: 2 });
    const stub = stubFetch(async (request) => {
      if (request.method === 'GET') return jsonResponse({ readyDraftCount: 2 });
      return request.method === 'PATCH'
        ? jsonResponse({ error: 'refused' }, REFUSED_STATUS)
        : jsonResponse({ slug: 'first' });
    });
    const changes: ChangeStatus[] = [];
    const deletions: DeleteDraft[] = [];
    const tree = mountWithClient(
      queryClient,
      <>
        <ProbeToday />
        <ProbeChange sink={(mutate) => changes.push(mutate)} />
        <ProbeDelete sink={(mutate) => deletions.push(mutate)} />
      </>,
    );

    changes[0]?.({ slug: 'first', status: 'pret' });
    deletions[0]?.({ slug: 'first' });
    await flushUntil(
      () =>
        queryClient.isMutating() === 0 &&
        stub.calls.some((request) => request.method === 'GET') &&
        queryClient.isFetching() === 0,
    );

    expect(queryClient.getQueryData(todayKeys.overview())).toEqual({ readyDraftCount: 2 });
    tree.unmount();
    stub.restore();
  });
});
