import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCompetitionNow } from './countdown.hook';
import { accountKeys } from './queries/account.queries';

const SERVER_NOW = '2027-01-17T12:00:00.000Z';
const READ_AT = Date.parse('2026-12-23T08:00:03.000Z');

function ClockProbe() {
  return <output>{useCompetitionNow(SERVER_NOW).toISOString()}</output>;
}

beforeEach(() => {
  vi.useFakeTimers({ now: READ_AT });
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: Number.POSITIVE_INFINITY, gcTime: Number.POSITIVE_INFINITY },
    },
  });
  queryClient.setQueryData(accountKeys.me(), { member: null });
  render(
    <QueryClientProvider client={queryClient}>
      <ClockProbe />
    </QueryClientProvider>,
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// @FollowsBlueprint test-hook-probe
describe('useCompetitionNow', () => {
  it('starts at the instant the server gave, even in the middle of a tick', () => {
    expect(screen.getByRole('status').textContent).toBe(SERVER_NOW);
  });

  it('goes on with the time that passes on the phone', () => {
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole('status').textContent).toBe('2027-01-17T12:00:57.000Z');
  });

  it('stops ticking once nothing shows it', () => {
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
});
