// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  editionKeys,
  useCreateEdition,
  useCurrentEdition,
  useDeleteEdition,
  useReplaceEdition,
  useTransitionEditionStatus,
} from './editions';

const makeEdition = (slug: string, status: string) => ({ slug, status });
const NEXT = makeEdition('lepin-2027', 'setup');
const FIELDS = {
  slug: 'lepin-2026',
  displayName: 'Lépin 2026',
  startsAt: '2026-06-13T04:00:00.000Z',
  endsAt: '2026-06-13T20:00:00.000Z',
};
const SEEN = { ...FIELDS, intervalMinutes: 60, trackDigest: 0 };
const LAST_YEAR_STILL_LIVE = makeEdition('lepin-2025', 'live');

interface Server {
  current: ReturnType<typeof makeEdition> | null;
  answerWrite: () => Response | Promise<Response>;
}

async function openTheCurrentEdition(server: Server, listed?: readonly object[]) {
  vi.stubGlobal('fetch', async (_input: unknown, init?: RequestInit) =>
    (init?.method ?? 'GET') === 'GET'
      ? Response.json({ edition: server.current })
      : server.answerWrite(),
  );
  const queryClient = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } });
  if (listed !== undefined) queryClient.setQueryData(editionKeys.list(), { editions: listed });
  const onFailure = vi.fn();
  const { result } = renderHook(
    () => ({
      current: useCurrentEdition(),
      remove: useDeleteEdition(onFailure),
      transition: useTransitionEditionStatus(onFailure),
      create: useCreateEdition(),
      replace: useReplaceEdition(),
    }),
    {
      wrapper: ({ children }: { readonly children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    },
  );
  await waitFor(() => {
    expect(result.current.current.data).toBeDefined();
  });
  return {
    onFailure,
    readShown: () => result.current.current.data?.edition,
    isListOutdated: () => queryClient.getQueryState(editionKeys.list())?.isInvalidated,
    write: {
      create: () => {
        act(() => {
          result.current.create.mutate({ ...FIELDS, gpxXml: '<gpx/>' });
        });
      },
      replace: () => {
        act(() => {
          result.current.replace.mutate({ ...FIELDS, seen: SEEN });
        });
      },
      transition: () => {
        act(() => {
          result.current.transition.mutate({ slug: 'lepin-2026', status: 'live' });
        });
      },
    },
    remove: (slug: string) => {
      act(() => {
        result.current.remove.mutate({ slug });
      });
    },
    start: (slug: string) => {
      act(() => {
        result.current.transition.mutate({ slug, status: 'live' });
      });
    },
  };
}

// @FollowsBlueprint test-query-hook
describe('the current edition after a write', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    ['the next one', NEXT],
    ['none', null],
  ])('is %s when the server says so once an edition is deleted', async (_case, currentEdition) => {
    const page = await openTheCurrentEdition({
      current: makeEdition('lepin-2026', 'setup'),
      answerWrite: () => Response.json({ currentEdition }),
    });
    page.remove('lepin-2026');
    await waitFor(() => {
      expect(page.readShown()).toEqual(currentEdition);
    });
  });

  it.each([
    ['still calls last year live', [LAST_YEAR_STILL_LIVE]],
    ['misses the edition just created', []],
  ])('is the race just started, though a list read before %s', async (_case, listed) => {
    const started = makeEdition('lepin-2026', 'live');
    const page = await openTheCurrentEdition(
      {
        current: makeEdition('lepin-2026', 'setup'),
        answerWrite: () => Response.json({ currentEdition: started }),
      },
      listed,
    );
    page.start('lepin-2026');
    await waitFor(() => {
      expect(page.readShown()).toEqual(started);
    });
    expect(page.isListOutdated()).toBe(true);
  });

  it('is read again when the server refuses the write, because the edition has started', async () => {
    const server: Server = {
      current: makeEdition('lepin-2026', 'setup'),
      answerWrite: () => {
        server.current = makeEdition('lepin-2026', 'live');
        return Response.json({ error: 'edition-already-started' }, { status: 409 });
      },
    };
    const page = await openTheCurrentEdition(server);
    page.remove('lepin-2026');
    await waitFor(() => {
      expect(page.readShown()?.status).toBe('live');
    });
    expect(page.onFailure).toHaveBeenCalledOnce();
  });

  it.each(['create', 'replace', 'transition'] as const)(
    'is the one the server names after « %s », and is read again when that is refused',
    async (write) => {
      const server: Server = {
        current: null,
        answerWrite: () => Response.json({ currentEdition: NEXT }),
      };
      const page = await openTheCurrentEdition(server);
      page.write[write]();
      await waitFor(() => {
        expect(page.readShown()).toEqual(NEXT);
      });

      server.current = LAST_YEAR_STILL_LIVE;
      server.answerWrite = () => Response.json({ error: 'refused' }, { status: 409 });
      page.write[write]();
      await waitFor(() => {
        expect(page.readShown()).toEqual(LAST_YEAR_STILL_LIVE);
      });
    },
  );
});
