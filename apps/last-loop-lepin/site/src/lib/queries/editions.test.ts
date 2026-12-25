import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { editionKeys, rollBackTheEditionCaches } from './editions';

const PREDICTED_CURRENT = { edition: { slug: 'lepin-2027', status: 'live' } };
const PREVIOUS_CURRENT = { edition: null };
const PREVIOUS_LIST = { editions: [] };

function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

// @FollowsBlueprint test-query-hook
describe('rollBackTheEditionCaches', () => {
  it('puts back the current edition that was cached before the write', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(editionKeys.current(), PREDICTED_CURRENT);

    rollBackTheEditionCaches(queryClient, PREVIOUS_LIST, PREVIOUS_CURRENT);

    expect(queryClient.getQueryData(editionKeys.current())).toEqual(PREVIOUS_CURRENT);
    expect(queryClient.getQueryData(editionKeys.list())).toEqual(PREVIOUS_LIST);
  });

  it('drops the predicted current edition when nothing was cached before the write', () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(editionKeys.current(), PREDICTED_CURRENT);

    rollBackTheEditionCaches(queryClient, undefined, undefined);

    expect(queryClient.getQueryData(editionKeys.current())).toBeUndefined();
    expect(queryClient.getQueryData(editionKeys.list())).toBeUndefined();
  });

  it('reads the current edition again for a screen that shows it', async () => {
    const queryClient = createTestQueryClient();
    const serverCurrent = { edition: null };
    const readCurrent = vi.fn(async () => serverCurrent);
    const observer = new QueryObserver(queryClient, {
      queryKey: editionKeys.current(),
      queryFn: readCurrent,
      staleTime: Number.POSITIVE_INFINITY,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    queryClient.setQueryData(editionKeys.current(), PREDICTED_CURRENT);
    readCurrent.mockClear();

    rollBackTheEditionCaches(queryClient, undefined, undefined);

    await vi.waitFor(() => {
      expect(readCurrent).toHaveBeenCalledOnce();
    });
    await vi.waitFor(() => {
      expect(queryClient.getQueryData(editionKeys.current())).toEqual(serverCurrent);
    });
    unsubscribe();
  });
});
