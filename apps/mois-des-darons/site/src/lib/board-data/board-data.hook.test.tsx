import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBoardData } from './board-data.hook';

const ON_5_JANUARY = '2027-01-05T11:00:00.000Z';
const ON_6_JANUARY = '2027-01-06T11:00:00.000Z';
const MOUSTACHE = { memberId: 'm2', pseudo: 'Moustache' };
const MEMBERS = [{ id: 'm2', pseudo: 'Moustache', goalPoints: 60 }];
const ANSWER_BY_PATH = {
  '/api/boards': { boards: [], members: MEMBERS },
  '/api/successes': {
    successes: [
      {
        id: 's1',
        task: { id: 'garage', title: 'Trier le garage' },
        declaredBy: { ...MOUSTACHE, photoVersion: null },
        declaredAt: '2027-01-05T08:20:00.000Z',
        points: 40,
        proof: 'none',
        isProofAdminsOnly: false,
        isRefused: false,
      },
    ],
  },
  '/api/tasks': {
    tasks: [
      {
        id: 'garage',
        title: 'Trier le garage',
        detail: null,
        limit: 'daily',
        proposedBy: MOUSTACHE,
        submittedAt: '2026-12-20T11:00:00.000Z',
        status: { kind: 'adopted', points: 40 },
        votes: [],
      },
    ],
  },
} as const;
type Path = keyof typeof ANSWER_BY_PATH;
const PATHS = ['/api/boards', '/api/successes', '/api/tasks'] as const;

function readBoards() {
  const broken = new Set<Path>();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input) => {
      const address = input instanceof Request ? input.url : String(input);
      const path = PATHS.find((candidate) => address.endsWith(candidate))!;
      return Promise.resolve(
        broken.has(path)
          ? Response.json({ error: 'unexpected-failure' }, { status: 500 })
          : Response.json(ANSWER_BY_PATH[path]),
      );
    }),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const open = () =>
    renderHook(({ now }) => useBoardData(now), {
      initialProps: { now: ON_5_JANUARY },
      wrapper: ({ children }: { readonly children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
  const haveAllFailed = () =>
    client
      .getQueryCache()
      .getAll()
      .every(({ state }) => state.status === 'error');
  return { broken, open, haveAllFailed };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-hook-probe
describe('useBoardData', () => {
  it('gathers the members, the tasks and the successes up to today', async () => {
    const { result, rerender } = readBoards().open();
    expect(result.current).toMatchObject({ data: undefined, isError: false });
    await waitFor(() => {
      expect(result.current.data).toMatchObject({
        members: MEMBERS,
        tasks: [{ id: 'garage' }],
        facts: [{ points: 40, member: 'm2' }],
      });
    });
    expect(result.current.data?.days).toHaveLength(5);
    rerender({ now: ON_6_JANUARY });
    expect(result.current.data?.days).toHaveLength(6);
  });

  it.each(PATHS)('fails without %s, and gathers everything once it is read again', async (path) => {
    const { broken, open } = readBoards();
    broken.add(path);
    const { result } = open();
    await waitFor(() => {
      expect(result.current).toMatchObject({ data: undefined, isError: true });
    });
    broken.clear();
    act(() => {
      result.current.refetch();
    });
    await waitFor(() => {
      expect(result.current.data?.facts).toHaveLength(1);
    });
    expect(result.current.isError).toBe(false);
  });

  it('keeps what it read when a later read fails', async () => {
    const { broken, open, haveAllFailed } = readBoards();
    const { result } = open();
    await waitFor(() => {
      expect(result.current.data).toBeDefined();
    });
    for (const path of PATHS) broken.add(path);
    act(() => {
      result.current.refetch();
    });
    await waitFor(() => {
      expect(haveAllFailed()).toBe(true);
    });
    expect(result.current.isError).toBe(false);
    expect(result.current.data?.facts).toHaveLength(1);
  });
});
