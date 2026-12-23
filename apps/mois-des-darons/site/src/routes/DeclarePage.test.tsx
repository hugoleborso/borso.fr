import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { accountKeys } from '../lib/queries/account.queries';
import { successesKeys } from '../lib/queries/successes.queries';
import { tasksKeys } from '../lib/queries/tasks.queries';
import { DeclarePage } from './DeclarePage';

const HALF_A_MINUTE_TO_MIDNIGHT = '2027-01-17T22:59:30.000Z';
const ONE_MINUTE = 60_000;
const MEMBER = {
  id: 'm1',
  pseudo: 'Moustache',
  goalPoints: 300,
  isAdmin: false,
  photoVersion: null,
};
const COMPETITION = {
  phase: 'running',
  now: HALF_A_MINUTE_TO_MIDNIGHT,
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
} as const;
const RUN = {
  id: 'run',
  title: 'Aller courir',
  detail: null,
  limit: 'daily',
  proposedBy: { memberId: 'm2', pseudo: 'Barbecue' },
  submittedAt: '2026-12-28T12:00:00.000Z',
  status: { kind: 'adopted', points: 20 },
  votes: [],
};
const RAN_TODAY = {
  id: 's1',
  task: { id: 'run', title: 'Aller courir' },
  declaredBy: { memberId: 'm1', pseudo: 'Moustache', photoVersion: null },
  declaredAt: '2027-01-17T08:00:00.000Z',
  points: 20,
  proof: 'none',
  isProofAdminsOnly: false,
  isRefused: false,
};

function openPage() {
  vi.useFakeTimers({ now: Date.parse(HALF_A_MINUTE_TO_MIDNIGHT) });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } },
  });
  queryClient.setQueryData(accountKeys.me(), { member: MEMBER, competition: COMPETITION });
  queryClient.setQueryData(tasksKeys.all, { tasks: [RUN] });
  queryClient.setQueryData(successesKeys.all, { successes: [RAN_TODAY] });
  render(
    <QueryClientProvider client={queryClient}>
      <DeclarePage member={MEMBER} competition={COMPETITION} />
    </QueryClientProvider>,
  );
}

function isRunOffered(): boolean {
  return screen.queryByRole('button', { name: /Aller courir/u }) !== null;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// @FollowsBlueprint test-component-render
describe('DeclarePage', () => {
  it('offers a daily task again once midnight passes in Paris, with the page left open', () => {
    openPage();
    expect(isRunOffered()).toBe(false);
    act(() => {
      vi.advanceTimersByTime(ONE_MINUTE);
    });
    expect(isRunOffered()).toBe(true);
  });
});
