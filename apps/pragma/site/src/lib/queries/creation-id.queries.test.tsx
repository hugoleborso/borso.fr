// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useIdentifyCreation } from './creation-id.queries';
import { createIsolatedQueryClient } from './queries.test-utils';

// @FollowsBlueprint test-query-hook
describe('useIdentifyCreation', () => {
  afterEach(cleanup);

  it('names a refused creation as before, and another one anew', async () => {
    const client = createIsolatedQueryClient();
    const { result } = renderHook(
      () => ({
        identify: useIdentifyCreation(),
        create: useMutation({
          mutationFn: (song: { readonly title: string }) =>
            Promise.reject(new Error(`create 400 ${song.title}`)),
        }),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    );
    const naima = result.current.identify({ title: 'Naima' });
    result.current.create.mutate(naima);
    await waitFor(() => expect(result.current.create.error).not.toBeNull());
    expect(result.current.identify({ title: 'Naima' })).toEqual(naima);
    expect(result.current.identify({ title: 'Dreams' }).id).not.toBe(naima.id);
  });
});
