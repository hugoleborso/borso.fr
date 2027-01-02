// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n';
import { formatHourMinute } from '../../lib/formatters.utils';
import type { RaceEditionDto, RunnerDto } from '../../lib/race.types';

const PUNCH = {
  id: 'punch-1',
  loopIndex: 1,
  finishedAt: '2026-06-13T04:42:00.000Z',
  voidedAt: null,
};

interface Exchange {
  readonly request: string;
  readonly body: unknown;
}

function stubApi(finishedAtByRead: readonly string[], correction: () => Response) {
  const exchanges: Exchange[] = [];
  const reads = [...finishedAtByRead];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input, 'http://site');
      const method = init?.method ?? 'GET';
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
      exchanges.push({ request: `${method} ${pathname}`, body });
      if (method === 'PUT') return Promise.resolve(correction());
      const finishedAt = reads.shift() ?? finishedAtByRead.at(-1);
      const punches = finishedAt === undefined ? [] : [{ ...PUNCH, finishedAt }];
      return Promise.resolve(Response.json({ punches }));
    }),
  );
  return exchanges;
}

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
const { buildCorrectedFinishedAt } = await import('./correction-panel.core');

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

// @FollowsBlueprint test-component-render
describe('CorrectionPanel', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('requests no runner punches on opening, then only those of the runner opened', async () => {
    const exchanges = stubApi([], () => Response.json({}));
    render(<CorrectionPanel edition={EDITION} onFailureChange={vi.fn()} />, {
      wrapper: Wrapper,
    });
    expect(exchanges).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    expect(exchanges.map(({ request }) => request)).toEqual([
      'GET /api/editions/lepin-2026/runners/bruno/punches',
    ]);
  });

  it('corrects its own correction, even when the read that follows the first one fails', async () => {
    const corrected = '2026-06-13T04:41:00.000Z';
    const exchanges = stubApi([PUNCH.finishedAt], () =>
      Response.json({ punch: { ...PUNCH, finishedAt: corrected, correctedAt: corrected } }),
    );
    const answer = fetch;
    vi.stubGlobal('fetch', async (...[input, init]: Parameters<typeof fetch>) => {
      const isRead = (init?.method ?? 'GET') === 'GET';
      const hasCorrected = exchanges.some(({ request }) => request.startsWith('PUT'));
      if (isRead && hasCorrected) return new Response(null, { status: 503 });
      return await answer(input, init);
    });
    const onFailureChange = vi.fn();
    render(<CorrectionPanel edition={EDITION} onFailureChange={onFailureChange} />, {
      wrapper: Wrapper,
    });
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    for (const time of ['0641', '0640']) {
      const [hours] = await screen.findAllByRole('spinbutton');
      if (hours !== undefined) await userEvent.click(hours);
      await userEvent.keyboard(time);
      await userEvent.click(screen.getByRole('button', { name: 'Fix' }));
    }
    const corrections = exchanges.filter(({ request }) => request.startsWith('PUT'));
    expect(corrections.map(({ body }) => body)).toMatchObject([
      { seen: { finishedAt: PUNCH.finishedAt } },
      { seen: { finishedAt: corrected } },
    ]);
  });

  it('keeps a time typed while the one before is being saved, and sends it over that one', async () => {
    const corrected = buildCorrectedFinishedAt(PUNCH.finishedAt, '06:41') ?? '';
    const correctedAgain = buildCorrectedFinishedAt(PUNCH.finishedAt, '06:40');
    const exchanges = stubApi([PUNCH.finishedAt, corrected], () =>
      Response.json({ punch: { ...PUNCH, finishedAt: corrected, correctedAt: corrected } }),
    );
    const answerAtOnce = fetch;
    const pendingSaves: (() => void)[] = [];
    vi.stubGlobal('fetch', async (...[input, init]: Parameters<typeof fetch>) => {
      const answer = await answerAtOnce(input, init);
      if (init?.method === 'PUT') await new Promise<void>((resolve) => pendingSaves.push(resolve));
      return answer;
    });
    render(<CorrectionPanel edition={EDITION} onFailureChange={vi.fn()} />, { wrapper: Wrapper });
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    const typeTime = async (time: string) => {
      const [hours] = await screen.findAllByRole('spinbutton');
      if (hours !== undefined) await userEvent.click(hours);
      await userEvent.keyboard(time);
    };
    await typeTime('0641');
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Fix' });
    await userEvent.click(save);
    await typeTime('0640');
    pendingSaves[0]?.();
    await vi.waitFor(() => {
      expect(save.disabled).toBe(false);
    });
    await userEvent.click(save);
    const corrections = exchanges.filter(({ request }) => request.startsWith('PUT'));
    expect(corrections.map(({ body }) => body)).toMatchObject([
      { finishedAt: corrected, seen: { finishedAt: PUNCH.finishedAt } },
      { finishedAt: correctedAgain, seen: { finishedAt: corrected } },
    ]);
  });

  it('takes no time during a save for a runner closed and opened again, then corrects over the saved one', async () => {
    const corrected = buildCorrectedFinishedAt(PUNCH.finishedAt, '06:41') ?? '';
    const correctedAgain = buildCorrectedFinishedAt(PUNCH.finishedAt, '06:40');
    const exchanges = stubApi([PUNCH.finishedAt, PUNCH.finishedAt, corrected], () =>
      Response.json({ punch: { ...PUNCH, finishedAt: corrected, correctedAt: corrected } }),
    );
    const answerAtOnce = fetch;
    const pendingSaves: (() => void)[] = [];
    vi.stubGlobal('fetch', async (...[input, init]: Parameters<typeof fetch>) => {
      const answer = await answerAtOnce(input, init);
      if (init?.method === 'PUT') await new Promise<void>((resolve) => pendingSaves.push(resolve));
      return answer;
    });
    render(<CorrectionPanel edition={EDITION} onFailureChange={vi.fn()} />, { wrapper: Wrapper });
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    const typeTime = async (time: string) => {
      const [hours] = await screen.findAllByRole('spinbutton');
      if (hours !== undefined) await userEvent.click(hours);
      await userEvent.keyboard(time);
    };
    await typeTime('0641');
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Fix' });
    await userEvent.click(save);
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    const shownHours = screen.getAllByRole('spinbutton')[0]?.textContent;
    await typeTime('0139');
    expect(screen.getAllByRole('spinbutton')[0]?.textContent).toBe(shownHours);
    const saveAgain = screen.getByRole<HTMLButtonElement>('button', { name: 'Fix' });
    expect(saveAgain.disabled).toBe(true);
    pendingSaves[0]?.();
    await vi.waitFor(() => {
      expect(saveAgain.disabled).toBe(false);
    });
    await typeTime('0640');
    await userEvent.click(saveAgain);
    const corrections = exchanges.filter(({ request }) => request.startsWith('PUT'));
    expect(corrections.map(({ body }) => body)).toMatchObject([
      { finishedAt: corrected, seen: { finishedAt: PUNCH.finishedAt } },
      { finishedAt: correctedAgain, seen: { finishedAt: corrected } },
    ]);
  });

  it('claims to have seen no time it was not shown when the answer to a save was lost', async () => {
    const corrected = buildCorrectedFinishedAt(PUNCH.finishedAt, '06:41') ?? '';
    const exchanges = stubApi([PUNCH.finishedAt, corrected], () =>
      Response.json({}, { status: 503 }),
    );
    render(<CorrectionPanel edition={EDITION} onFailureChange={vi.fn()} />, { wrapper: Wrapper });
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    for (const time of ['0641', '0640']) {
      const [hours] = await screen.findAllByRole('spinbutton');
      if (hours !== undefined) await userEvent.click(hours);
      await userEvent.keyboard(time);
      await userEvent.click(screen.getByRole('button', { name: 'Fix' }));
      await vi.waitFor(() => {
        expect(exchanges.at(-1)?.request).toMatch(/^GET/u);
      });
    }
    const corrections = exchanges.filter(({ request }) => request.startsWith('PUT'));
    expect(corrections[1]?.body).toMatchObject({ seen: { finishedAt: PUNCH.finishedAt } });
  });

  it('shows the time another organiser saved when a correction made over the old one is refused', async () => {
    const corrected = '2026-06-13T04:39:00.000Z';
    const exchanges = stubApi([PUNCH.finishedAt, corrected], () =>
      Response.json({ error: 'change-conflict', fields: ['finishedAt'] }, { status: 409 }),
    );
    const onFailureChange = vi.fn();
    render(<CorrectionPanel edition={EDITION} onFailureChange={onFailureChange} />, {
      wrapper: Wrapper,
    });
    await userEvent.click(screen.getByRole('button', { name: /bruno/ }));
    const readTime = () =>
      screen
        .getAllByRole('spinbutton')
        .map(({ textContent }) => textContent)
        .join(':');
    const [hours] = await screen.findAllByRole('spinbutton');
    expect(hours).toBeDefined();
    if (hours !== undefined) await userEvent.click(hours);
    await userEvent.keyboard('0641');
    expect(readTime()).toBe('06:41');
    await userEvent.click(screen.getByRole('button', { name: 'Fix' }));

    await vi.waitFor(() => {
      expect(onFailureChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          key: 'admin.corrections.changed-meanwhile',
          parameters: expect.objectContaining({ name: 'bruno', detail: '06:41' }),
        }),
      );
    });
    expect(exchanges.find(({ request }) => request.startsWith('PUT'))?.body).toMatchObject({
      seen: { finishedAt: PUNCH.finishedAt },
    });
    expect(readTime()).toBe(formatHourMinute(new Date(corrected)));
  });
});
