import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { punchKeys, useVoidPunch } from './punches';

const EDITION_SLUG = 'lepin-2027';
const RUNNER_SLUG = 'ada';
const REFUSED_STATUS = 500;

type VoidPunch = ReturnType<typeof useVoidPunch>['mutate'];

function mountVoidPunch(queryClient: QueryClient): VoidPunch {
  const published: VoidPunch[] = [];
  function Probe(): null {
    published.push(useVoidPunch().mutate);
    return null;
  }
  act(() => {
    createRoot(document.createElement('div')).render(
      createElement(QueryClientProvider, { client: queryClient }, createElement(Probe)),
    );
  });
  const [voidPunch] = published;
  if (voidPunch === undefined) throw new Error('the probe never published its mutate handle');
  return voidPunch;
}

// @FollowsBlueprint test-query-hook
describe('useVoidPunch', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('puts back the refused punch and keeps the one voided after it out', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const answers = [
      Response.json({ error: 'refused' }, { status: REFUSED_STATUS }),
      Response.json({ ok: true }),
    ].values();
    const answer = vi.fn(async () => answers.next().value);
    vi.stubGlobal('fetch', answer);
    const queryClient = new QueryClient();
    const runnerKey = punchKeys.forRunner(EDITION_SLUG, RUNNER_SLUG);
    queryClient.setQueryData(runnerKey, { punches: [{ id: 'first' }, { id: 'second' }] });
    const voidPunch = mountVoidPunch(queryClient);

    await act(async () => {
      voidPunch({ punchId: 'first', editionSlug: EDITION_SLUG, runnerSlug: RUNNER_SLUG });
      voidPunch({ punchId: 'second', editionSlug: EDITION_SLUG, runnerSlug: RUNNER_SLUG });
      await vi.waitFor(() => expect(queryClient.isMutating()).toBe(0));
    });

    expect(answer).toHaveBeenCalledTimes(2);
    expect(queryClient.getQueryData(runnerKey)).toEqual({ punches: [{ id: 'first' }] });
  });
});
