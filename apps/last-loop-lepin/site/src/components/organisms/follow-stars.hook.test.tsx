// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFollowStars } from './follow-stars.hook';

const SLUG = 'lepin-2027';
const refusedRunners = new Set<string>();

async function answerFollow(input: string | URL): Promise<Response> {
  const runnerSlug = new URL(String(input), 'http://test').pathname.split('/').at(-1) ?? '';
  return refusedRunners.has(runnerSlug)
    ? Response.json({ error: 'refused' }, { status: 500 })
    : Response.json({ runnerSlugs: [runnerSlug] });
}

function openStars() {
  const client = new QueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useFollowStars(SLUG), { wrapper }).result;
}

// @FollowsBlueprint test-component-render
describe('useFollowStars', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', answerFollow);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    refusedRunners.clear();
  });

  it('names each runner whose follow was refused, until the next try', async () => {
    refusedRunners.add('alice').add('bruno');
    const stars = openStars();
    expect(stars.current.runnersNotSaved).toEqual([]);

    act(() => {
      stars.current.toggle('alice', false);
      stars.current.toggle('bruno', false);
    });
    await waitFor(() => {
      expect(stars.current.runnersNotSaved).toEqual(['alice', 'bruno']);
    });

    refusedRunners.clear();
    act(() => {
      stars.current.toggle('alice', false);
    });
    expect(stars.current.runnersNotSaved).toEqual([]);
  });

  it('forgets the refusal when it is asked to', async () => {
    refusedRunners.add('alice');
    const stars = openStars();
    act(() => {
      stars.current.toggle('alice', false);
    });
    await waitFor(() => {
      expect(stars.current.runnersNotSaved).toEqual(['alice']);
    });

    act(() => {
      stars.current.clearFailure();
    });
    expect(stars.current.runnersNotSaved).toEqual([]);
  });
});
