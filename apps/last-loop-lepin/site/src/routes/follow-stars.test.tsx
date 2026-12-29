// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import english from '../i18n/en.json';
import '../i18n/i18n';
import type { RaceEditionDto, RankedRelayTeamDto } from '../lib/race.types';

vi.mock('../components/organisms/CourseMap', () => ({ CourseMap: () => null }));
vi.mock('../lib/text-room.adapter', () => ({
  measureTextWidth: () => Infinity,
  watchTextRoom: () => vi.fn(),
}));

const { RunnerProfilePage } = await import('./RunnerProfilePage');
const { SpectatorPage } = await import('./SpectatorPage');

const HOUR_MS = 3_600_000;
const DRAWN_AFTER_MS = 50;
const SLUG = 'lepin-2027';
const FOLLOWS = `/api/follows/${SLUG}`;
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString();

const EDITION: RaceEditionDto = {
  slug: SLUG,
  displayName: 'Last Loop Lépin 2027',
  startsAt: fromNow(-1.5),
  endsAt: fromNow(14),
  sunriseAt: fromNow(-1),
  sunsetAt: fromNow(12),
  intervalMinutes: 60,
  status: 'live',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

const buildEntry = (displayName: string, index: number): RankedRelayTeamDto => ({
  runner: {
    editionSlug: SLUG,
    slug: displayName.toLowerCase(),
    displayName,
    photoKey: null,
    photoUrl: null,
    bib: index + 1,
  },
  rank: index + 1,
  status: { kind: 'in-race', lastLoop: 1 },
  lastLoopDurationMs: null,
  lastFinishedAt: null,
  currentRunnerName: null,
});

const ANSWER_BY_READ: Readonly<Record<string, unknown>> = {
  '/api/editions/current': { edition: EDITION },
  [`/api/editions/${SLUG}`]: { edition: EDITION },
  [`/api/editions/${SLUG}/runners/alice`]: { runner: buildEntry('Alice', 0).runner },
  [`/api/editions/${SLUG}/runners/alice/punches`]: { punches: [] },
  [`/api/editions/${SLUG}/registration`]: { registration: { stations: [] } },
  [`/api/editions/${SLUG}/passages`]: { passages: [] },
  [`/api/standings/${SLUG}`]: {
    standings: {
      ranked: ['Alice', 'Bruno', 'Chloe'].map(buildEntry),
      relayRanked: ['Diane', 'Emile'].map(buildEntry),
      raceEnded: false,
      fastestLap: [],
    },
    mostRecentCorrectionAt: null,
  },
  [`/api/standings/${SLUG}/events`]: { loopFinishes: [], runnersOut: [] },
  '/api/auth/me': { account: null },
};

type Answer = (response: Response) => void;

const heldAnswers = new Map<string, Answer>();
const held = { isHoldingFollows: false };
const followedOnTheServer = new Set<string>();

async function hold(name: string): Promise<Response> {
  return new Promise((answer) => {
    heldAnswers.set(name, answer);
  });
}

async function answerReadsAndHoldFollows(input: string | URL, init?: RequestInit) {
  const path = new URL(String(input), 'http://test').pathname;
  if ((init?.method ?? 'GET') !== 'GET') return hold(path.slice(FOLLOWS.length + 1));
  if (path !== FOLLOWS) return Response.json(ANSWER_BY_READ[path] ?? {});
  return held.isHoldingFollows ? hold('read') : following(...followedOnTheServer);
}

async function waitUntilDrawn(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, DRAWN_AFTER_MS);
    });
  });
}

async function answer(name: string, response: Response): Promise<void> {
  const answerHeld = await waitFor(() => {
    const found = heldAnswers.get(name);
    if (found === undefined) throw new Error(`nothing held for ${name}`);
    return found;
  });
  if (name !== 'read' && response.ok && !followedOnTheServer.delete(name)) {
    followedOnTheServer.add(name);
  }
  answerHeld(response);
  await waitUntilDrawn();
}

const following = (...runnerSlugs: string[]) => Response.json({ runnerSlugs });

function open(page: ReactNode, client = new QueryClient()): QueryClient {
  localStorage.setItem('last-loop-lepin.device-id', '3f0b9c1e-6d2a-4c55-9f0e-2b7f5f0c9a11');
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
  return client;
}

async function openRunnerList(): Promise<QueryClient> {
  const client = open(<SpectatorPage />);
  await userEvent.click(await screen.findByRole('tab', { name: english.live.tabs.list }));
  await waitFor(() => {
    expect(listFollowed()).toEqual(['Chloe']);
  });
  return client;
}

const findStars = () =>
  screen.getAllByRole<HTMLButtonElement>('button', {
    name: /^(?:Follow|Stop following) \w+$/,
  });

const readName = (star: HTMLElement) => star.getAttribute('aria-label')?.split(' ').at(-1);

function listStars(isListed: (star: HTMLButtonElement) => boolean) {
  return [
    ...new Set(
      findStars()
        .filter(isListed)
        .map((star) => readName(star) ?? ''),
    ),
  ].toSorted((left, right) => left.localeCompare(right));
}

const listFollowed = () => listStars((star) => star.getAttribute('aria-pressed') === 'true');
const listHeld = () => listStars((star) => star.disabled);

async function tapStar(name: string): Promise<void> {
  const star = findStars().findLast((candidate) => readName(candidate) === name);
  if (star === undefined) throw new Error(`no star for ${name}`);
  await userEvent.click(star);
}

// @FollowsBlueprint test-component-render
describe('the follow stars of a live race', () => {
  beforeEach(() => {
    followedOnTheServer.add('chloe');
    vi.stubGlobal('fetch', answerReadsAndHoldFollows);
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    heldAnswers.clear();
    followedOnTheServer.clear();
    held.isHoldingFollows = false;
  });

  it.each([
    { place: 'runner list', opener: null, first: 'Alice', second: 'Bruno' },
    { place: 'relay list', opener: english.live.race.relay, first: 'Diane', second: 'Emile' },
    { place: 'follow sheet', opener: english.follow.sheet.open, first: 'Alice', second: 'Bruno' },
  ])(
    'holds in the $place each star until its own answer, and no other',
    async ({ opener, first, second }) => {
      await openRunnerList();
      if (opener !== null) await userEvent.click(screen.getByRole('button', { name: opener }));
      await tapStar(first);
      await tapStar(second);
      expect(listHeld()).toEqual([first, second]);
      await answer(second.toLowerCase(), following(second.toLowerCase(), 'chloe'));
      expect(listHeld()).toEqual([first]);
    },
  );

  it('leaves the star of the runner beside the map free while another one is saved', async () => {
    await openRunnerList();
    await userEvent.click(screen.getByRole('tab', { name: english['course-card'].runner }));
    expect(findStars().filter((star) => readName(star) === 'Chloe')).toHaveLength(2);
    await tapStar('Alice');
    expect(listHeld()).toEqual(['Alice']);
  });

  it.each([
    { order: 'reverse order', alice: ['alice', 'chloe'], bruno: ['alice', 'bruno', 'chloe'] },
    {
      order: 'reverse order, neither knowing the other',
      alice: ['alice', 'chloe'],
      bruno: ['bruno', 'chloe'],
    },
  ])('keeps both runners when two follows are answered in $order', async ({ alice, bruno }) => {
    await openRunnerList();
    await tapStar('Alice');
    await tapStar('Bruno');
    await answer('bruno', following(...bruno));
    await answer('alice', following(...alice));
    expect(listFollowed()).toEqual(['Alice', 'Bruno', 'Chloe']);
  });

  it('keeps a runner no longer followed out of the list, whatever is answered after', async () => {
    await openRunnerList();
    await tapStar('Chloe');
    await tapStar('Alice');
    await answer('chloe', following());
    await answer('alice', following('alice', 'chloe'));
    expect(listFollowed()).toEqual(['Alice']);
  });

  it('keeps a follow answered before a reading of the list that left first', async () => {
    const client = await openRunnerList();
    held.isHoldingFollows = true;
    void client.invalidateQueries({ queryKey: ['follows', SLUG] });
    await tapStar('Alice');
    const answerFirstReading = heldAnswers.get('read');
    held.isHoldingFollows = false;
    await answer('alice', following('alice', 'chloe'));
    answerFirstReading?.(following('chloe'));
    await waitUntilDrawn();
    expect(listFollowed()).toEqual(['Alice', 'Chloe']);
  });

  it('keeps a follow answered after its page was left, before a reading that left first', async () => {
    const client = await openRunnerList();
    held.isHoldingFollows = true;
    void client.invalidateQueries({ queryKey: ['follows', SLUG] });
    await tapStar('Alice');
    cleanup();
    await answer('alice', following('alice', 'chloe'));
    await answer('read', following('chloe'));
    expect(client.getQueryData(['follows', SLUG])).toEqual({ runnerSlugs: ['chloe', 'alice'] });
  });

  it('shows a runner followed from another tab once a follow is answered', async () => {
    await openRunnerList();
    followedOnTheServer.add('bruno');
    await tapStar('Alice');
    await answer('alice', following('alice', 'bruno', 'chloe'));
    expect(listFollowed()).toEqual(['Alice', 'Bruno', 'Chloe']);
  });

  it('says that a follow failed even when another one left after it, until the next try', async () => {
    await openRunnerList();
    await tapStar('Alice');
    await tapStar('Bruno');
    await answer('alice', Response.json({ error: 'refused' }, { status: 500 }));
    await answer('bruno', following('bruno', 'chloe'));
    expect(screen.getByRole('alert').textContent).toBe(`Alice · ${english.follow.failed}`);
    await tapStar('Alice');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('names every runner whose follow failed', async () => {
    await openRunnerList();
    await tapStar('Alice');
    await tapStar('Bruno');
    await answer('bruno', Response.json({ error: 'refused' }, { status: 500 }));
    await answer('alice', Response.json({ error: 'refused' }, { status: 500 }));
    expect(screen.getByRole('alert').textContent).toBe(`Bruno, Alice · ${english.follow.failed}`);
  });

  it('says in the header of a runner that his follow failed, without his name again', async () => {
    open(<RunnerProfilePage editionSlug={SLUG} runnerSlug="alice" />);
    await waitFor(() => {
      expect(findStars()).toHaveLength(1);
    });
    await tapStar('Alice');
    expect(screen.queryByRole('alert')).toBeNull();
    await answer('alice', Response.json({ error: 'refused' }, { status: 500 }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('Follow not saved. Try again.');
    expect(alert.closest('header')?.textContent).toContain('Alice');
  });

  it('holds the star of a runner whose page is opened again while it is saved', async () => {
    const page = <RunnerProfilePage editionSlug={SLUG} runnerSlug="alice" />;
    const client = open(page);
    await waitFor(() => {
      expect(findStars()).toHaveLength(1);
    });
    await tapStar('Alice');
    cleanup();
    open(page, client);
    await waitFor(() => {
      expect(listHeld()).toEqual(['Alice']);
    });
    await answer('alice', following('alice'));
    expect([listHeld(), listFollowed()]).toEqual([[], ['Alice']]);
  });
});
