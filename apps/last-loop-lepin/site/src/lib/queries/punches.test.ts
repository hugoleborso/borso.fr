// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '../query-client.setup';
import { punchKeys, useRunnerPunches, useVoidPunch } from './punches';

const EDITION_SLUG = 'lepin-2027';
const RUNNER_SLUG = 'ada';
const REFUSED_STATUS = 500;

type VoidPunch = ReturnType<typeof useVoidPunch>['mutateAsync'];

function mountRunnerPunches() {
  const published: VoidPunch[] = [];
  const shown: (readonly string[] | undefined)[] = [];
  function Probe(): null {
    published.push(useVoidPunch().mutateAsync);
    const { data } = useRunnerPunches(EDITION_SLUG, RUNNER_SLUG);
    shown.push(data?.punches.map(({ id }) => id));
    return null;
  }
  const root = createRoot(document.createElement('div'));
  act(() => {
    root.render(createElement(QueryClientProvider, { client: queryClient }, createElement(Probe)));
  });
  return { published, shown, unmount: () => act(() => root.unmount()) };
}

// @FollowsBlueprint test-query-hook
describe('useVoidPunch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    queryClient.clear();
  });

  it('takes a voided punch off the list once it is voided, and leaves a refused one there', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const answers = [
      Response.json({ punches: [{ id: 'first' }, { id: 'second' }] }),
      Response.json({ error: 'refused' }, { status: REFUSED_STATUS }),
      Response.json({ ok: true }),
    ].values();
    const answer = vi.fn(async () => answers.next().value);
    vi.stubGlobal('fetch', answer);
    const { published, shown, unmount } = mountRunnerPunches();
    await act(async () => await vi.waitFor(() => expect(shown.at(-1)).toHaveLength(2)));
    shown.length = 0;

    await act(async () => {
      await Promise.allSettled(
        ['first', 'second'].map(async (punchId) =>
          published[0]?.({ punchId, editionSlug: EDITION_SLUG, runnerSlug: RUNNER_SLUG }),
        ),
      );
    });

    expect(answer).toHaveBeenCalledTimes(3);
    expect(shown.every((punchIds) => punchIds?.includes('first'))).toBe(true);
    expect(queryClient.getQueryData(punchKeys.forRunner(EDITION_SLUG, RUNNER_SLUG))).toEqual({
      punches: [{ id: 'first' }],
    });
    unmount();
  });
});
