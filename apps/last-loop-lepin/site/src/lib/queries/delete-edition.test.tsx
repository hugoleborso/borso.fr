// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { editionKeys, useCurrentEdition, useDeleteEdition } from './editions';

const setupEdition = (slug: string) => ({
  slug,
  status: 'setup',
  startsAt: `${slug.slice(-4)}-06-13T04:00:00.000Z`,
  endsAt: `${slug.slice(-4)}-06-13T20:00:00.000Z`,
});

async function openTheCurrentEdition(slugs: readonly string[], isListRead: boolean) {
  const remaining = slugs.map(setupEdition);
  const held: (() => void)[] = [];
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    if (init?.method !== 'DELETE') return Response.json({ edition: remaining[0] ?? null });
    await new Promise<void>((resolve) => {
      held.push(resolve);
    });
    const slug = String(input).split('/').at(-1);
    const index = remaining.findIndex((edition) => edition.slug === slug);
    if (index === -1) return Response.json({ error: 'edition-not-found' }, { status: 404 });
    remaining.splice(index, 1);
    return Response.json({ currentEdition: remaining[0] ?? null });
  });
  const queryClient = new QueryClient();
  if (isListRead) queryClient.setQueryData(editionKeys.list(), { editions: [...remaining] });
  const { result } = renderHook(
    () => ({ current: useCurrentEdition(), remove: useDeleteEdition(vi.fn()) }),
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
    currentSlug: () => result.current.current.data?.edition?.slug,
    deleteEdition: async (slug: string) =>
      act(async () => {
        result.current.remove.mutate({ slug });
        await Promise.resolve();
      }),
    answerNextDelete: async () => {
      await waitFor(() => {
        expect(held).toHaveLength(1);
      });
      await act(async () => {
        held.pop()?.();
        await new Promise((resolve) => {
          setTimeout(resolve, 20);
        });
      });
    },
  };
}

// @FollowsBlueprint test-query-hook
describe('useDeleteEdition', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows the next current edition the server names, when the list was never read', async () => {
    const page = await openTheCurrentEdition(['lepin-2026', 'lepin-2027'], false);
    await page.deleteEdition('lepin-2026');
    await page.answerNextDelete();
    await waitFor(() => {
      expect(page.currentSlug()).toBe('lepin-2027');
    });
  });

  it('never brings back an edition deleted just before', async () => {
    const page = await openTheCurrentEdition(['lepin-2026', 'lepin-2027', 'lepin-2028'], true);
    await page.deleteEdition('lepin-2026');
    await waitFor(() => {
      expect(page.currentSlug()).toBe('lepin-2027');
    });
    await page.deleteEdition('lepin-2027');
    await waitFor(() => {
      expect(page.currentSlug()).toBe('lepin-2028');
    });
    await page.answerNextDelete();
    await waitFor(() => {
      expect(page.currentSlug()).toBe('lepin-2028');
    });
    await page.answerNextDelete();
    await waitFor(() => {
      expect(page.currentSlug()).toBe('lepin-2028');
    });
  });

  it('does not bring back an edition deleted twice before the first answer', async () => {
    const page = await openTheCurrentEdition(['lepin-2026', 'lepin-2027'], false);
    await page.deleteEdition('lepin-2026');
    await page.deleteEdition('lepin-2026');
    await page.answerNextDelete();
    await page.answerNextDelete();
    await waitFor(() => {
      expect(page.currentSlug()).toBe('lepin-2027');
    });
  });

  it('reads the edition again when the server refuses, because it has started', async () => {
    let status = 'setup';
    vi.stubGlobal('fetch', async (_input: unknown, init?: RequestInit) => {
      if (init?.method !== 'DELETE')
        return Response.json({ edition: { slug: 'lepin-2026', status } });
      status = 'live';
      return Response.json({ error: 'edition-already-started' }, { status: 409 });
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
      expect(result.current.current.data?.edition?.status).toBe('setup');
    });
    act(() => {
      result.current.remove.mutate({ slug: 'lepin-2026' });
    });
    await waitFor(() => {
      expect(result.current.current.data?.edition?.status).toBe('live');
    });
  });

  it('shows no edition once the last one is deleted', async () => {
    const page = await openTheCurrentEdition(['lepin-2026'], false);
    await page.deleteEdition('lepin-2026');
    await page.answerNextDelete();
    await waitFor(() => {
      expect(page.currentSlug()).toBeUndefined();
    });
  });
});
