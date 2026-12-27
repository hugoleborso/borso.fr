import { onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api.client';
import { SIGNED_IN, SIGNED_OUT, sessionKeys } from './queries/session.queries';
import { holdAnswer } from './queries/queries.test-utils';
import { queryClient } from './query-client.setup';
import { todayKeys } from './queries/today.queries';
import { dismissToast, readShownToast, showToast } from './toast.hook';

async function readFailingWith(status: number): Promise<void> {
  await queryClient
    .query({
      queryKey: ['messages', status],
      queryFn: () => Promise.reject(new ApiError(status, `messages ${status}`, null)),
    })
    .catch(() => undefined);
}

describe('a session the server stops accepting', () => {
  afterEach(() => {
    queryClient.clear();
  });

  it('ends in the tab as soon as a read is refused as unauthorised, so the gate shows sign-in', async () => {
    queryClient.setQueryData(sessionKeys.current(), SIGNED_IN);

    await readFailingWith(401);

    expect(queryClient.getQueryData(sessionKeys.current())).toStrictEqual(SIGNED_OUT);
  });

  it('stays open when a read fails for another reason', async () => {
    queryClient.setQueryData(sessionKeys.current(), SIGNED_IN);

    await readFailingWith(500);

    expect(queryClient.getQueryData(sessionKeys.current())).toStrictEqual(SIGNED_IN);
  });
});

// @FollowsBlueprint test-pure-unit
describe('an action made offline', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
    queryClient.clear();
  });

  it('is refused at once, and is never sent once the network is back', async () => {
    onlineManager.setOnline(false);
    const send = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const write = queryClient.getMutationCache().build(queryClient, { mutationFn: send });
    const outcome = write.execute(undefined).catch((error: unknown) => error);
    await vi.waitFor(() => {
      expect(write.state.status).toBe('error');
    });
    expect(await outcome).toStrictEqual(new TypeError('Failed to fetch'));

    onlineManager.setOnline(true);
    await queryClient.resumePausedMutations();

    expect(send).toHaveBeenCalledOnce();
  });
});

// @FollowsBlueprint test-pure-unit
describe('the failure on the screen', () => {
  afterEach(() => {
    dismissToast();
    queryClient.clear();
  });

  it('goes away as soon as an action is tried again, before its answer', async () => {
    showToast({ tone: 'danger', message: 'Échec de l’enregistrement' });
    const answer = holdAnswer<null>();
    const shownWhileSending = vi.fn();
    const write = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => {
        shownWhileSending(readShownToast());
        return await answer.promise;
      },
    });
    const sent = write.execute(undefined);
    await vi.waitFor(() => {
      expect(shownWhileSending).toHaveBeenCalledExactlyOnceWith(null);
    });
    answer.resolve(null);
    await sent;
  });
});

describe('the app icon badge', () => {
  afterEach(() => {
    queryClient.clear();
    vi.unstubAllGlobals();
  });

  it('follows the pending proposal count of the today overview, optimistic changes included', () => {
    const setAppBadge = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { setAppBadge });
    queryClient.setQueryData(['messages', 'other'], { pendingProposalCount: 9 });
    queryClient.setQueryData(todayKeys.overview(), { pendingProposalCount: 2 });
    queryClient.setQueryData(todayKeys.overview(), { pendingProposalCount: 1 });
    expect(setAppBadge.mock.calls).toEqual([[2], [1]]);
  });
});
