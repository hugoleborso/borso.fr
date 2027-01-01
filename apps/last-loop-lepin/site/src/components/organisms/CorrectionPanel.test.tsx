// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n';
import type { RaceEditionDto, RunnerDto } from '../../lib/race.types';

const punchesRequests = vi.fn<(runnerSlug: string, isEnabled: boolean) => void>();

vi.mock('../../lib/queries/punches', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRunnerPunches: (_editionSlug: string, runnerSlug: string, isEnabled = true) => {
    punchesRequests(runnerSlug, isEnabled);
    return { data: undefined };
  },
  useCorrectPunch: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useVoidPunch: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function buildRunner(slug: string, bib: number): RunnerDto {
  return {
    editionSlug: 'lepin-2026',
    slug,
    displayName: slug,
    photoKey: null,
    photoUrl: null,
    bib,
  };
}

const RUNNERS = [buildRunner('alice', 1), buildRunner('bruno', 2), buildRunner('chloe', 3)];

vi.mock('../../lib/queries/runners', () => ({
  useRunnerRoster: () => ({ data: { runners: RUNNERS } }),
}));

vi.mock('../../lib/queries/standings', () => ({
  useLiveEvents: () => ({ data: { loopFinishes: [] } }),
}));

vi.mock('../../observability/sentry', () => ({
  recordAnalyticsEvent: () => undefined,
}));

const { CorrectionPanel } = await import('./CorrectionPanel');

const EDITION: RaceEditionDto = {
  slug: 'lepin-2026',
  displayName: 'Last Loop Lépin 2026',
  startsAt: '2026-06-13T04:00:00.000Z',
  endsAt: '2026-06-13T20:00:00.000Z',
  sunriseAt: '2026-06-13T03:45:00.000Z',
  sunsetAt: '2026-06-13T19:45:00.000Z',
  intervalMinutes: 60,
  status: 'live',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

function Wrapper({ children }: { readonly children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function listRunnersWhosePunchesAreRequested(): readonly string[] {
  const requested = punchesRequests.mock.calls.filter(([, isEnabled]) => isEnabled);
  return [...new Set(requested.map(([runnerSlug]) => runnerSlug))];
}

// @FollowsBlueprint test-component-render
describe('CorrectionPanel', () => {
  beforeEach(() => {
    punchesRequests.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('requests no runner punches on opening, then only those of the runner opened', async () => {
    render(<CorrectionPanel edition={EDITION} onFailureChange={vi.fn()} />, {
      wrapper: Wrapper,
    });
    expect(listRunnersWhosePunchesAreRequested()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    expect(listRunnersWhosePunchesAreRequested()).toEqual(['bruno']);
  });
});
