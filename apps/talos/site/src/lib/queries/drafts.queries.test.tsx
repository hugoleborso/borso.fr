import { afterEach, describe, expect, it } from 'vitest';
import { draftKeys, useDeleteDraft } from './drafts.queries';
import {
  createIsolatedQueryClient,
  flushUntil,
  jsonResponse,
  mountWithClient,
  stubFetch,
} from './queries.test-utils';
import { todayKeys } from './today.queries';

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
