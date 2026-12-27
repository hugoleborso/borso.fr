// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import french from '../i18n/fr.json';
import { i18next } from '../i18n/i18n';
import { editionKeys } from '../lib/queries/editions';
import type { RaceEditionDto, RankedRunnerDto } from '../lib/race.types';
import { AdminPage } from './AdminPage';

const EDITION: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Last Loop Lépin 2027',
  startsAt: '2027-05-15T04:00:00.000Z',
  endsAt: '2027-05-15T20:00:00.000Z',
  sunriseAt: '2027-05-15T04:05:00.000Z',
  sunsetAt: '2027-05-15T19:00:00.000Z',
  intervalMinutes: 60,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

const RUNNER_OUT: RankedRunnerDto = {
  runner: {
    editionSlug: EDITION.slug,
    slug: 'alice',
    displayName: 'Alice',
    photoKey: null,
    photoUrl: null,
    bib: 1,
  },
  rank: 1,
  status: { kind: 'dnf', outAtLoop: 1, reason: 'manual' },
  lastLoopDurationMs: null,
  lastFinishedAt: null,
};

const ORGANISER = { id: 'a1', email: 'o@example.test', displayName: 'Orga', isOrganiser: true };
const GONE = { status: 404, error: 'edition-not-found', editionAfter: null };
const ANSWER_DELAY_MS = 50;
const LOST_SESSION = 'Session terminée. Reconnecte-toi.';
const LOST_NETWORK = 'Pas de connexion. Réessaie.';

const LAST_YEAR: RaceEditionDto = {
  ...EDITION,
  slug: 'lepin-2026',
  displayName: 'Last Loop Lépin 2026',
  startsAt: '2026-05-16T04:00:00.000Z',
  endsAt: '2026-05-16T20:00:00.000Z',
  status: 'finished',
};

const { tab, setup, finish } = french.admin;
const SHOWN_BY_STATUS = {
  setup: setup['start-action'],
  live: `${EDITION.displayName} · ${setup.status.live}`,
  finished: `${EDITION.displayName} · ${setup.status.finished}`,
} as const;

interface WriteAnswer {
  readonly status: number;
  readonly error?: string;
  readonly editionAfter: RaceEditionDto | null;
  readonly isHeld?: boolean;
  readonly areLaterReadsFailing?: boolean;
}

function openAdminPage(
  edition: RaceEditionDto,
  answer: WriteAnswer,
  listed: readonly RaceEditionDto[] | null = [edition],
): QueryClient {
  let stored: RaceEditionDto | null = edition;
  let isAnswered = false;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://localhost');
    if ((init?.method ?? 'GET') !== 'GET') {
      await new Promise((resolve) => {
        if (answer.isHeld !== true) setTimeout(resolve, ANSWER_DELAY_MS);
      });
      stored = answer.editionAfter;
      isAnswered = true;
      if (answer.error !== undefined) {
        return Response.json({ error: answer.error }, { status: answer.status });
      }
      return Response.json(
        init?.method === 'DELETE'
          ? { slug: edition.slug, deleted: true, edition: stored }
          : { slug: edition.slug, status: stored?.status },
      );
    }
    if (isAnswered && answer.areLaterReadsFailing === true) {
      return Response.json({ error: 'unavailable' }, { status: 503 });
    }
    if (pathname === '/api/auth/me') return Response.json({ account: ORGANISER });
    if (pathname === '/api/editions/current') return Response.json({ edition: stored });
    if (pathname === `/api/standings/${EDITION.slug}`) {
      return Response.json({
        standings: { ranked: [RUNNER_OUT], relayRanked: [], raceEnded: false, fastestLap: [] },
        mostRecentCorrectionAt: null,
      });
    }
    return Response.json({ error: 'not-found' }, { status: 404 });
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
  });
  if (listed !== null) queryClient.setQueryData(editionKeys.list(), { editions: listed });
  render(
    <QueryClientProvider client={queryClient}>
      <AdminPage />
    </QueryClientProvider>,
  );
  return queryClient;
}

async function press(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name }));
}

// @FollowsBlueprint test-component-render
describe('AdminPage', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  beforeEach(() => {
    vi.stubGlobal('confirm', () => true);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    ['start', french.admin.setup['start-action'], GONE, french.admin.setup['edition-gone']],
    ['deletion', french.admin.setup.delete, GONE, french.admin.setup['edition-gone']],
    [
      'deletion of a started edition',
      french.admin.setup.delete,
      {
        status: 409,
        error: 'edition-already-started',
        editionAfter: { ...EDITION, status: 'live' as const },
      },
      french.admin.setup['delete-locked'],
    ],
  ])('says why a %s is refused', async (_name, action, answer, message) => {
    openAdminPage(EDITION, answer);
    await press(french.admin.tab.setup);
    await press(action);
    expect(await screen.findByText(message)).toBeDefined();
  });

  it.each([
    ['a lost session', Response.json({ error: 'sign-in-required' }, { status: 401 }), LOST_SESSION],
    ['a lost network', new TypeError('Failed to fetch'), LOST_NETWORK],
  ])(
    'says %s in words when a start, a change or a deletion fails',
    async (_name, outcome, message) => {
      openAdminPage(EDITION, GONE);
      await press(tab.setup);
      await screen.findByRole('button', { name: setup['start-action'] });
      vi.stubGlobal('fetch', async () => {
        if (outcome instanceof Error) throw outcome;
        return outcome.clone();
      });
      for (const action of [setup['start-action'], setup['update-action'], setup.delete]) {
        await press(action);
        expect(await screen.findByText(message)).toBeDefined();
      }
    },
  );

  it('says why the end of the race is refused', async () => {
    openAdminPage({ ...EDITION, status: 'live' }, GONE);
    await press(french.admin.finish.action);
    expect(await screen.findByText(french.admin.setup['edition-gone'])).toBeDefined();
  });

  it('says why the reopening of a finished edition is refused', async () => {
    openAdminPage({ ...EDITION, status: 'finished' }, GONE);
    await press(french.admin.tab.setup);
    await press(french.admin.setup.reopen);
    expect(await screen.findByText(french.admin.setup['edition-gone'])).toBeDefined();
  });

  it('shows the started edition once the start is accepted', async () => {
    openAdminPage(EDITION, { status: 200, editionAfter: { ...EDITION, status: 'live' } });
    await press(french.admin.tab.setup);
    await press(french.admin.setup['start-action']);
    expect(
      await screen.findByText(`${EDITION.displayName} · ${french.admin.setup.status.live}`),
    ).toBeDefined();
  });

  it('shows the create form once the only edition is deleted, even when the next read fails', async () => {
    openAdminPage(EDITION, { status: 200, editionAfter: null, areLaterReadsFailing: true });
    await press(french.admin.tab.setup);
    await press(french.admin.setup.delete);
    expect(await screen.findByText(french.admin.setup['create-title'])).toBeDefined();
    expect(screen.queryByRole('button', { name: french.admin.setup.delete })).toBeNull();
  });

  it.each([
    ['a start', 'setup', tab.setup, setup['start-action'], 'live'],
    ['the end of the race', 'live', tab.punch, finish.action, 'finished'],
    ['a reopening', 'finished', tab.setup, setup.reopen, 'setup'],
  ] as const)(
    'shows %s once accepted, even when the next read fails',
    async (_name, before, opened, action, after) => {
      const edition = { ...EDITION, status: before };
      const queryClient = openAdminPage(
        edition,
        { status: 200, editionAfter: { ...EDITION, status: after }, areLaterReadsFailing: true },
        [edition, LAST_YEAR],
      );
      await press(opened);
      await press(action);
      await waitFor(() => {
        expect(queryClient.getQueryState(editionKeys.current())?.status).toBe('error');
      });
      await press(tab.setup);
      expect(await screen.findByText(SHOWN_BY_STATUS[after])).toBeDefined();
      expect(queryClient.getQueryData(editionKeys.list())).toEqual({
        editions: [{ ...EDITION, status: after }, LAST_YEAR],
      });
    },
  );

  it('shows the saved track and name, even when the next read fails', async () => {
    const saved = {
      ...EDITION,
      displayName: 'Mine',
      gpx: { ...EDITION.gpx, distanceMeters: 7_400 },
    };
    const queryClient = openAdminPage(EDITION, GONE, [EDITION, LAST_YEAR]);
    await press(tab.setup);
    expect(await screen.findByText(/^GPX · 5,8/)).toBeDefined();
    vi.stubGlobal('fetch', async (_input: string | URL | Request, init?: RequestInit) =>
      init?.method === 'PUT'
        ? Response.json({ edition: saved })
        : Response.json({ error: 'unavailable' }, { status: 503 }),
    );
    await press(setup['update-action']);
    await waitFor(() => {
      expect(queryClient.getQueryState(editionKeys.current())?.status).toBe('error');
    });
    expect(screen.getByText(/^GPX · 7,4/)).toBeDefined();
    expect(queryClient.getQueryData(editionKeys.list())).toEqual({ editions: [saved, LAST_YEAR] });
    expect(queryClient.getQueryData(editionKeys.detail(EDITION.slug))).toEqual({ edition: saved });
  });

  it.each([
    ['no list was read', null, undefined],
    ['the list was read', [EDITION, LAST_YEAR], { editions: [LAST_YEAR] }],
  ])(
    'shows the edition left by a deletion when %s, even when the next read fails',
    async (_name, listed, listAfter) => {
      const queryClient = openAdminPage(
        EDITION,
        { status: 200, editionAfter: LAST_YEAR, areLaterReadsFailing: true },
        listed,
      );
      await press(tab.setup);
      await press(setup.delete);
      expect(
        await screen.findByText(`${LAST_YEAR.displayName} · ${setup.status.finished}`),
      ).toBeDefined();
      expect(queryClient.getQueryData(editionKeys.list())).toEqual(listAfter);
    },
  );

  it.each([
    ['a start', 'setup', tab.setup, setup['start-action'], setup.starting],
    ['a deletion', 'setup', tab.setup, setup.delete, setup.deleting],
    ['the end of the race', 'live', tab.punch, finish.action, finish.pending],
    ['a reopening', 'finished', tab.setup, setup.reopen, setup.updating],
  ] as const)(
    'keeps the button of %s waiting while the request runs',
    async (_name, status, opened, action, waiting) => {
      openAdminPage({ ...EDITION, status }, { ...GONE, isHeld: true });
      await press(opened);
      await press(action);
      expect(await screen.findByRole('button', { name: waiting })).toHaveProperty('disabled', true);
    },
  );
});
