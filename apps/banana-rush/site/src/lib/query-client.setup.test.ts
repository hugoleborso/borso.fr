import { onlineManager } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { queryClient } from './query-client.setup';

afterEach(() => {
  onlineManager.setOnline(true);
});

// @FollowsBlueprint test-pure-unit
describe('queryClient', () => {
  it('fails a write at once while the phone is offline, and never sends it later', async () => {
    onlineManager.setOnline(false);
    let sendCount = 0;
    const write = queryClient.getMutationCache().build(queryClient, {
      mutationFn: () => {
        sendCount += 1;
        return Promise.reject(new TypeError('Failed to fetch'));
      },
    });
    await expect(write.execute(undefined)).rejects.toThrow('Failed to fetch');
    expect(write.state.isPaused).toBe(false);

    onlineManager.setOnline(true);
    await queryClient.resumePausedMutations();
    expect(sendCount).toBe(1);
  });
});
