// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { editionKeys, useCurrentEdition, useDeleteEdition } from './editions';

// @FollowsBlueprint test-query-hook
describe('useDeleteEdition', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows the edition that becomes the current one, on a page that never showed the list', async () => {
    const remaining = ['lepin-2026', 'lepin-2027'];
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === 'DELETE') remaining.pop();
      const url = new URL(input instanceof Request ? input.url : input, 'http://localhost');
      const editions = remaining.map((slug) => ({
        slug,
        status: 'setup',
        startsAt: `${slug.slice(-4)}-06-13T04:00:00.000Z`,
      }));
      return Response.json(
        url.pathname === '/api/editions' ? { editions } : { edition: editions.at(-1) },
      );
    });
    const queryClient = new QueryClient();
    const { result } = renderHook(
      () => ({ current: useCurrentEdition(), remove: useDeleteEdition(vi.fn()) }),
      {
        wrapper: ({ children }: { readonly children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      },
    );
    await waitFor(() => {
      expect(result.current.current.data?.edition?.slug).toBe('lepin-2027');
    });
    await waitFor(() => {
      expect(queryClient.getQueryData(editionKeys.list())).toBeDefined();
    });
    await act(async () => result.current.remove.mutateAsync({ slug: 'lepin-2027' }));
    await waitFor(() => {
      expect(result.current.current.data?.edition?.slug).toBe('lepin-2026');
    });
  });
});
