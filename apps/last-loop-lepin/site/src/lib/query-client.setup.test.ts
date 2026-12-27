import { MutationObserver } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { registrationKeys } from './queries/registration.queries';
import { queryClient } from './query-client.setup';

const MINE = registrationKeys.mine('lepin-2027');

// @FollowsBlueprint test-query-hook
describe('queryClient', () => {
  afterEach(() => {
    queryClient.clear();
  });

  it.each([
    ['edition-not-found', true],
    ['request-not-found', false],
  ])('after a change refused with %s, reads the place again: %s', async (error, isReadAgain) => {
    queryClient.setQueryData(MINE, { registration: null });
    const change = new MutationObserver(queryClient, {
      mutationFn: async () => await Promise.reject(new ApiError(404, { error, opensAt: null })),
    });

    await expect(change.mutate()).rejects.toThrow('API 404');

    expect(queryClient.getQueryState(MINE)?.isInvalidated).toBe(isReadAgain);
  });
});
