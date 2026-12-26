// @vitest-environment jsdom
import type { QueryClient } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { HomePage } from './HomePage';
import { bandListKey } from '../../lib/band/band-lists.core';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));

const DAY_MS = 86_400_000;
const MEMBER = { id: 'member-1', firstName: 'Ada', color: '#c0392b' };
const GUITAR = { id: 'guitar-1', name: 'Guitar', icon: 'guitar', family: 'harmonic', position: 0 };
const NEXT_PRACTICE = {
  id: 'session-next',
  kind: 'practice',
  date: new Date(Date.now() + 3 * DAY_MS).toISOString(),
  venue: 'Studio Bleu',
};
const PRACTICE_TODAY = {
  id: 'session-next',
  kind: 'practice',
  date: new Date().toISOString(),
  venue: null,
};
const EVENING_PRACTICE = {
  ...NEXT_PRACTICE,
  date: '2099-11-12T19:00:00.000Z',
};
const LATER_CONCERT = {
  id: 'session-later',
  kind: 'concert',
  date: new Date(Date.now() + 10 * DAY_MS).toISOString(),
  venue: 'Le Petit Bain',
};
const PAST_PRACTICE = {
  id: 'session-past',
  kind: 'practice',
  date: new Date(Date.now() - 3 * DAY_MS).toISOString(),
  venue: null,
};
const SETLIST = {
  id: 'setlist-1',
  name: 'Wednesday',
  status: 'locked',
  songCount: 2,
  sessionIds: ['session-next'],
  sessionPlaces: [{ sessionId: 'session-next', position: 0 }],
};
const SONGS = [
  {
    id: 'song-a',
    title: 'Superstition',
    artist: '',
    defaultLineup: { [MEMBER.id]: [GUITAR.id] },
    durationSeconds: 1800,
  },
  { id: 'song-b', title: 'Valerie', artist: '', defaultLineup: {}, durationSeconds: 1080 },
];
const ENTRIES = [
  { id: 'entry-a', setlistId: 'setlist-1', songId: 'song-a', position: 0, lineupOverride: null },
  { id: 'entry-b', setlistId: 'setlist-1', songId: 'song-b', position: 1, lineupOverride: null },
];
const MY_TASK = {
  id: 'task-1',
  title: 'Send the setlist to the sound engineer',
  notes: '',
  status: 'todo',
  assigneeId: MEMBER.id,
  songId: null,
  dueDate: null,
};
const SIGNED_IN = {
  memberId: MEMBER.id,
  firstName: MEMBER.firstName,
  color: MEMBER.color,
  username: 'ada',
  phone: null,
  email: null,
  calendarFeeds: [],
};

const STREAKS = {
  today: '2026-10-29',
  mine: { days: 12, isTodayCounted: true, jokersLeftThisWeek: 2, week: [] },
  band: { days: 4, isTodayCounted: true },
  members: [
    {
      memberId: MEMBER.id,
      firstName: MEMBER.firstName,
      color: MEMBER.color,
      flame: { days: 12, isTodayCounted: true, jokersLeftThisWeek: 2, week: [] },
    },
  ],
};

function answerHomeApi(sessions: readonly unknown[], streaksStatus = 200, streaks = STREAKS) {
  return (request: Request): Response => {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/streaks') return jsonResponse(streaks, streaksStatus);
    if (pathname === '/api/sessions') return jsonResponse({ sessions });
    if (pathname === '/api/setlists') return jsonResponse({ setlists: [SETLIST] });
    if (pathname === '/api/setlists/entries') return jsonResponse({ entries: ENTRIES });
    if (pathname === '/api/songs') return jsonResponse({ songs: SONGS });
    if (pathname === '/api/instruments') return jsonResponse({ instruments: [GUITAR] });
    if (pathname === '/api/members') return jsonResponse({ members: [MEMBER] });
    if (pathname === '/api/tasks') return jsonResponse({ tasks: [MY_TASK] });
    if (pathname === '/api/me') return jsonResponse(SIGNED_IN);
    return jsonResponse(EMPTY_BAND_ANSWERS[pathname] ?? {});
  };
}

function renderHomePage(queryClient: QueryClient = createIsolatedQueryClient()): void {
  render(
    <BandProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the home page', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('shows the next session with its place, setlist, song count and total time', async () => {
    const answer = answerHomeApi([LATER_CONCERT, NEXT_PRACTICE, PAST_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const card = await screen.findByRole('region', { name: 'Next session' });
    expect(within(card).getByText('Practice')).toBeTruthy();
    expect(within(card).getByText(NEXT_PRACTICE.venue)).toBeTruthy();
    expect(await within(card).findByText(SETLIST.name)).toBeTruthy();
    expect(await within(card).findByText('2 songs · 48 min')).toBeTruthy();
  });

  it('gives the next session its start time on the band clock in Paris', async () => {
    const answer = answerHomeApi([EVENING_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const card = await screen.findByRole('region', { name: 'Next session' });
    expect(within(card).getByRole('link', { name: 'Thu, Nov 12, 2099 · 20:00' })).toBeTruthy();
  });

  it('names the next concert on the card when the next session is a practice', async () => {
    const answer = answerHomeApi([LATER_CONCERT, NEXT_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const card = await screen.findByRole('region', { name: 'Next session' });
    const concertLink = within(card).getByRole('link', { name: /Next concert/ });
    expect(concertLink.getAttribute('href')).toBe(`/sessions/${LATER_CONCERT.id}`);
    const facts = within(concertLink).getByText(new RegExp(LATER_CONCERT.venue));
    expect(facts.classList.contains('truncate')).toBe(false);
    expect(facts.textContent).not.toMatch(/20\d\d/);
  });

  it('does not repeat the concert when the next session is that concert', async () => {
    const answer = answerHomeApi([LATER_CONCERT]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const card = await screen.findByRole('region', { name: 'Next session' });
    expect(within(card).queryByRole('link', { name: /Next concert/ })).toBe(null);
  });

  it('offers Open the setlist as its one primary action', async () => {
    const answer = answerHomeApi([NEXT_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const link = await screen.findByRole('link', { name: 'Open the setlist' });
    expect(link.getAttribute('href')).toBe(`/setlists/${SETLIST.id}`);
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
  });

  it('offers Start the practice on the practice day, as its one primary action', async () => {
    const answer = answerHomeApi([PRACTICE_TODAY]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const link = await screen.findByRole('link', { name: 'Start the practice' });
    expect(link.getAttribute('href')).toBe(`/sessions/${PRACTICE_TODAY.id}/practice`);
    expect(document.querySelectorAll('[data-variant="primary"]')).toHaveLength(1);
  });

  it('keeps the next session and the tabs in the header, so the list alone scrolls', async () => {
    const answer = answerHomeApi([NEXT_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const list = await screen.findByRole('list', { name: 'My part' });
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('region', { name: 'Next session' })).toBeTruthy();
    expect(within(header).getByRole('tab', { name: 'My tasks' })).toBeTruthy();
    expect(header.contains(list)).toBe(false);
    expect(list.closest('[data-fits-screen]')).not.toBeNull();
    expect(list.classList.contains('overflow-y-auto')).toBe(true);
    fireEvent.click(within(header).getByRole('tab', { name: 'My tasks' }));
    const tasks = await screen.findByRole('list', { name: 'My tasks' });
    expect(tasks.closest('[data-fits-screen]')).not.toBeNull();
    expect(tasks.classList.contains('overflow-y-auto')).toBe(true);
  });

  it('lists the songs the member plays and their open tasks', async () => {
    const answer = answerHomeApi([NEXT_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const part = await screen.findByRole('list', { name: 'My part' });
    expect(within(part).getByText('Superstition')).toBeTruthy();
    expect(within(part).queryByText('Valerie')).toBe(null);
    expect(screen.queryByRole('list', { name: 'My tasks' })).toBe(null);
    fireEvent.click(screen.getByRole('tab', { name: 'My tasks' }));
    const tasks = await screen.findByRole('list', { name: 'My tasks' });
    expect(screen.queryByRole('list', { name: 'My part' })).toBe(null);
    expect(within(tasks).getByText(MY_TASK.title)).toBeTruthy();
  });

  it('opens a task in the task sheet', async () => {
    const answer = answerHomeApi([NEXT_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    fireEvent.click(await screen.findByRole('tab', { name: 'My tasks' }));
    fireEvent.click(await screen.findByRole('button', { name: MY_TASK.title }));
    const sheet = screen.getByRole('dialog', { name: 'Edit task' });
    expect(within(sheet).getByLabelText('Title')).toHaveProperty('value', MY_TASK.title);
  });

  it('shows an empty state with New session when no session is ahead', async () => {
    const answer = answerHomeApi([PAST_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    fireEvent.click(await screen.findByRole('button', { name: 'New session' }));
    expect(screen.getByRole('dialog', { name: 'New practice' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Next session' })).toBe(null);
  });

  it('puts one chip with both flames on the title line, and a tap opens the streak sheet', async () => {
    const answer = answerHomeApi([NEXT_PRACTICE]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    const header = await screen.findByRole('banner');
    const chip = await within(header).findByRole('button', {
      name: 'Your flame, 12 days. Band flame, 4 days.',
    });
    expect(within(header).getAllByRole('button', { name: /flame/ })).toHaveLength(1);
    const marks = [...chip.querySelectorAll('svg[data-flame-mark]')];
    expect(marks.map((mark) => mark.getAttribute('data-flame-mark'))).toEqual(['blaze', 'bonfire']);
    expect(marks[1]?.getAttribute('class')).toContain('motion-safe:animate-flame-flicker');
    fireEvent.click(chip);
    const sheet = screen.getByRole('dialog', { name: 'Flames' });
    expect(within(sheet).getByText(MEMBER.firstName)).toBeTruthy();
    expect(recordProductEvent).toHaveBeenCalledWith('streak_sheet_opened');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Flames' })).toBe(null);
  });

  it('names one day in the singular on the chip', async () => {
    const oneDay = {
      ...STREAKS,
      mine: { ...STREAKS.mine, days: 1 },
      band: { ...STREAKS.band, days: 1 },
    };
    const answer = answerHomeApi([NEXT_PRACTICE], 200, oneDay);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    expect(
      await within(await screen.findByRole('banner')).findByRole('button', {
        name: 'Your flame, 1 day. Band flame, 1 day.',
      }),
    ).toBeTruthy();
  });

  it('shows no flame when the flames cannot be read, and the rest of Home still works', async () => {
    const answer = answerHomeApi([NEXT_PRACTICE], 403);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    const queryClient = createIsolatedQueryClient();
    renderHomePage(queryClient);
    await waitFor(() =>
      expect(queryClient.getQueryState(bandListKey('streaks'))?.status).toBe('error'),
    );
    expect(await screen.findByRole('region', { name: 'Next session' })).toBeTruthy();
    await screen.findByRole('link', { name: 'Open the setlist' });
    expect(screen.queryByRole('button', { name: /flame/ })).toBe(null);
    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Visitor QR code' }),
    ).toBeTruthy();
  });

  it('offers the visitor QR code in the header even with no session ahead', async () => {
    const answer = answerHomeApi([]);
    stub = stubFetch((request) => Promise.resolve(answer(request)));
    renderHomePage();
    await screen.findByRole('button', { name: 'New session' });
    fireEvent.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Visitor QR code' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Visitor QR code' });
    expect(within(sheet).getByText(globalThis.location.host)).toBeTruthy();
  });
});
