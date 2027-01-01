// eslint-disable-next-line no-restricted-imports -- the test drives the library under the hook
import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { registrationKeys } from './queries/registration.queries';
import { queryClient } from './query-client.setup';

afterEach(() => {
  onlineManager.setOnline(true);
  queryClient.clear();
});

// @FollowsBlueprint test-pure-unit
describe('queryClient', () => {
  it('fails a write at once while the phone is offline, and never sends it later', async () => {
    onlineManager.setOnline(false);
    const write = queryClient.getMutationCache().build(queryClient, {
      mutationFn: () => Promise.reject(new TypeError('Failed to fetch')),
    });
    await expect(write.execute(undefined)).rejects.toThrow('Failed to fetch');
    expect(write.state.isPaused).toBe(false);
  });

  it.each([
    ['edition-not-found', true],
    ['request-not-found', false],
  ])('after a change refused with %s, reads the place again: %s', async (error, isReadAgain) => {
    const mine = registrationKeys.mine('lepin-2027');
    queryClient.setQueryData(mine, { registration: null });
    const change = new MutationObserver(queryClient, {
      mutationFn: async () => await Promise.reject(new ApiError(404, { error, opensAt: null })),
    });

    await expect(change.mutate()).rejects.toThrow('API 404');

    expect(queryClient.getQueryState(mine)?.isInvalidated).toBe(isReadAgain);
  });
});
