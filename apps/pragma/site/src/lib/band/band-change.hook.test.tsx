// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIsolatedQueryClient } from '../queries/queries.test-utils';
import { useBandChange } from './band-change.hook';
import type { BandChange } from './change-waiter.utils';

interface Renaming {
  readonly songId: string;
  readonly title: string;
}

const RENAMING: Renaming = { songId: 'song-1', title: 'Karma' };

function renderChange(make: (renaming: Renaming) => BandChange) {
  const client = createIsolatedQueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useBandChange(make, { content: ['title'] }), { wrapper }).result;
}

// @FollowsBlueprint test-query-hook
describe('useBandChange', () => {
  afterEach(cleanup);

  it('makes the change of what the screen sends, and gives back what the server answered', async () => {
    const make = vi.fn(() => ({
      kept: Promise.resolve(true),
      answered: Promise.resolve({ id: 'song-1' }),
    }));
    const change = renderChange(make);
    const answer = await act(() => change.current.mutateAsync(RENAMING));
    expect(answer).toEqual({ id: 'song-1' });
    expect(make).toHaveBeenCalledExactlyOnceWith(RENAMING);
  });

  it('fails as the server refused it, even once the change is on the disk', async () => {
    const refusal = new Error('refused');
    const change = renderChange(() => ({
      kept: Promise.resolve(true),
      answered: Promise.reject(refusal),
    }));
    await act(() => expect(change.current.mutateAsync(RENAMING)).rejects.toBe(refusal));
  });
});
