// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { PendingLearningsLink } from './PendingLearningsLink';

function serveToday(pendingLearningCount: number): FetchStub {
  return stubFetch(async () =>
    jsonResponse({
      pendingProposalCount: 0,
      pendingLearningCount,
      commitmentCounts: { owed: 0, awaited: 0 },
      readyDraftCount: 0,
      lastRuns: null,
    }),
  );
}

function mountLink(): MountedTree {
  return mountWithClient(
    createIsolatedQueryClient(),
    <MemoryRouter>
      <PendingLearningsLink />
    </MemoryRouter>,
  );
}

describe('the pending learnings line of « Jour »', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    fetchStub?.restore();
  });

  it('shows how many learnings wait, as a link to their screen', async () => {
    fetchStub = serveToday(3);
    const tree = mountLink();
    await flushUntil(() => tree.container.querySelector('a') !== null);
    const link = tree.container.querySelector('a');
    expect(link?.textContent).toBe('3 apprentissages à trancher');
    expect(link?.getAttribute('href')).toBe('/learnings');
    tree.unmount();
  });

  it('shows nothing when no learning waits', async () => {
    fetchStub = serveToday(0);
    const tree = mountLink();
    await flushUntil(() => fetchStub?.calls.length === 1);
    await flushTasks();
    expect(tree.container.querySelector('a')).toBeNull();
    tree.unmount();
  });
});
