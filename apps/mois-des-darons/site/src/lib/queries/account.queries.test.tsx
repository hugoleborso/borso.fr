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

// @FollowsBlueprint test-query-hook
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
