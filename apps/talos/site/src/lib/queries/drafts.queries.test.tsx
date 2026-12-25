// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { queryClient } from '../query-client.setup';
import { draftKeys, useDeleteDraft, useDrafts } from './drafts.queries';
import { flushUntil, jsonResponse, mountWithClient, stubFetch } from './queries.test-utils';
import { todayKeys } from './today.queries';

const REFUSED_STATUS = 500;
const FIRST = { slug: 'first', status: 'pret' };
const SECOND = { slug: 'second', status: 'pret' };

type DeleteDraft = ReturnType<typeof useDeleteDraft>['mutate'];

function mountDrafts() {
  const published: DeleteDraft[] = [];
  const shown: (number | undefined)[] = [];
  function Probe(): null {
    published.push(useDeleteDraft().mutate);
    shown.push(useDrafts().data?.items.length);
    return null;
  }
  return { published, shown, tree: mountWithClient(queryClient, <Probe />) };
}

function stubServer(isRefused: (slug: string) => boolean) {
  const kept = new Map([FIRST, SECOND].map((draft) => [draft.slug, draft]));
  return stubFetch(async (request) => {
    if (request.method === 'GET') return jsonResponse({ items: [...kept.values()] });
    const slug = request.url.split('/').at(-1) ?? '';
    if (isRefused(slug)) return jsonResponse({ error: 'refused' }, REFUSED_STATUS);
    kept.delete(slug);
    return jsonResponse({ slug });
  });
}

// @FollowsBlueprint test-query-hook
describe('useDeleteDraft', () => {
  let restore: (() => void) | null = null;
  afterEach(() => {
    restore?.();
    queryClient.clear();
  });

  it('keeps the second deleted draft off the screen when the first is refused', async () => {
    queryClient.setQueryData(draftKeys.list(), { items: [FIRST, SECOND] });
    const stub = stubServer((slug) => slug === FIRST.slug);
    ({ restore } = stub);
    const { published, shown, tree } = mountDrafts();
    shown.length = 0;

    published[0]?.({ slug: FIRST.slug });
    published[0]?.({ slug: SECOND.slug });
    await flushUntil(() => stub.calls.some(({ method }) => method === 'GET'));
    await flushUntil(() => queryClient.isFetching() === 0);

    expect(shown).not.toContain(2);
    expect(queryClient.getQueryData(draftKeys.list())).toEqual({ items: [FIRST] });
    tree.unmount();
  });

  it('puts back the draft and the count when a lone deletion is refused', async () => {
    queryClient.setQueryData(draftKeys.list(), { items: [FIRST, SECOND] });
    queryClient.setQueryData(todayKeys.overview(), { readyDraftCount: 2 });
    const stub = stubServer(() => true);
    ({ restore } = stub);
    const { published, tree } = mountDrafts();

    published[0]?.({ slug: FIRST.slug });
    await flushUntil(() => stub.calls.length === 1 && queryClient.isMutating() === 0);

    expect(queryClient.getQueryData(draftKeys.list())).toEqual({ items: [FIRST, SECOND] });
    expect(queryClient.getQueryData(todayKeys.overview())).toEqual({ readyDraftCount: 2 });
    tree.unmount();
  });
});
