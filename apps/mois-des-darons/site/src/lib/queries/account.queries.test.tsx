import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMe } from './account.queries';

function MeProbe() {
  const session = useMe();
  return (
    <output>{session.error?.message ?? session.data?.member?.pseudo ?? session.status}</output>
  );
}

function renderMe(status: number, body: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(body, { status }))),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MeProbe />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/**
 * @Blueprint test-query-hook
 * @BlueprintName Query Hook Test
 * @BlueprintUsage Use for testing a query or mutation hook against the answers a server can give.
 * @BlueprintDescription Mounts a probe component that does nothing but publish what the hook returns, under a query client created for this test alone so no cache leaks between cases. The transport is a stubbed `fetch`, so the hook runs its real request and its real parsing, and each case names one answer and what the hook makes of it, a failure included.
 */
describe('useMe', () => {
  it('reads the signed-in member', async () => {
    renderMe(200, JSON.stringify({ member: { pseudo: 'Papa Perceuse' } }));
    expect(await screen.findByText('Papa Perceuse')).toBeTruthy();
  });

  it('fails with a code when a gateway answers its own page', async () => {
    renderMe(502, '<html>Bad gateway</html>');
    expect(await screen.findByText('unexpected-failure')).toBeTruthy();
  });
});
