import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { editionKeys, writeTheEditionsOptimistically } from './editions';

const NO_CURRENT = { edition: null };
const LEPIN = { slug: 'lepin-2027', status: 'live', raceStartsAt: '2027-06-05T08:00:00.000Z' };
const AUTUMN = { ...LEPIN, slug: 'autumn-2027' };

function createTestQueryClient(): QueryClient {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(editionKeys.list(), { editions: [LEPIN, AUTUMN] });
  return queryClient;
}

async function deleteEdition(queryClient: QueryClient, slug: string): Promise<() => void> {
  return await writeTheEditionsOptimistically(queryClient, (editions) =>
    editions.filter((edition) => edition.slug !== slug),
  );
}

// @FollowsBlueprint test-query-hook
describe('writeTheEditionsOptimistically', () => {
  it('takes back a refused deletion and keeps the one sent after it', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(editionKeys.current(), { edition: LEPIN });

    const undo = await deleteEdition(queryClient, LEPIN.slug);
    await deleteEdition(queryClient, AUTUMN.slug);
    expect(queryClient.getQueryData(editionKeys.current())).toEqual(NO_CURRENT);
    undo();

    expect(queryClient.getQueryData(editionKeys.list())).toEqual({ editions: [LEPIN] });
    expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: LEPIN });
  });

  it('drops the predicted current edition when nothing was cached before the write', async () => {
    const queryClient = createTestQueryClient();

    const undo = await deleteEdition(queryClient, LEPIN.slug);
    expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: AUTUMN });
    undo();

    expect(queryClient.getQueryData(editionKeys.current())).toBeUndefined();
  });

  it('keeps the current edition a later write predicted', async () => {
    const queryClient = createTestQueryClient();

    const undo = await deleteEdition(queryClient, LEPIN.slug);
    await deleteEdition(queryClient, AUTUMN.slug);
    undo();

    expect(queryClient.getQueryData(editionKeys.current())).toEqual({ edition: LEPIN });
  });

  it('reads the current edition again for a screen that shows it', async () => {
    const queryClient = createTestQueryClient();
    const readCurrent = vi.fn(async () => NO_CURRENT);
    const observer = new QueryObserver(queryClient, {
      queryKey: editionKeys.current(),
      queryFn: readCurrent,
      staleTime: Number.POSITIVE_INFINITY,
    });
    const undo = await deleteEdition(queryClient, LEPIN.slug);
    const unsubscribe = observer.subscribe(() => undefined);
    readCurrent.mockClear();

    undo();

    await vi.waitFor(() => {
      expect(readCurrent).toHaveBeenCalledOnce();
    });
    await vi.waitFor(() => {
      expect(queryClient.getQueryData(editionKeys.current())).toEqual(NO_CURRENT);
    });
    unsubscribe();
  });
});
