// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BAND_CALENDAR_ID, bandCalendarSubscribeAddress } from '../../lib/band-calendar.utils';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { FindSlotPage } from './FindSlotPage';
import { SessionsPage } from './SessionsPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';

const SLOTS = [
  { start: '2026-11-03T18:00:00.000Z', end: '2026-11-03T20:00:00.000Z' },
  { start: '2026-11-05T18:00:00.000Z', end: '2026-11-05T20:00:00.000Z' },
  { start: '2026-11-10T18:00:00.000Z', end: '2026-11-10T20:00:00.000Z' },
];
const MEMBERS = [
  { id: 'member-ada', firstName: 'Ada', color: '#c0392b' },
  { id: 'member-bo', firstName: 'Bo', color: '#2f8f6b' },
];

function answerApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/free-slots') {
    return jsonResponse({
      slots: SLOTS,
      excludedMembers: [
        {
          memberId: 'member-bo',
          reason: 'no-calendar',
          calendarName: null,
          calendarPosition: null,
        },
      ],
    });
  }
  if (pathname === '/api/members') return jsonResponse({ members: MEMBERS });
  if (pathname === '/api/sessions') return jsonResponse({ sessions: [] });
  return new Response(null, { status: 404 });
}

async function renderAt(page: JSX.Element, path: string): Promise<void> {
  render(
    <BandProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
    </BandProvider>,
  );
  await whenBandStarted();
}

// @FollowsBlueprint test-component-render
describe('finding a slot', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('is reached from one Find a slot link on Sessions, which no longer lists free slots', async () => {
    await renderAt(<SessionsPage />, '/sessions');
    const link = await screen.findByRole('link', { name: 'Find a slot' });
    expect(link.getAttribute('href')).toBe('/sessions/slots');
    expect(link.closest('header')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /^Book a practice/ })).toBeNull();
    expect(stub?.calls.some((request) => request.url.includes('/api/free-slots'))).toBe(false);
  });

  it('lists the free slots under a fixed header, with the missing calendars counted in it', async () => {
    await renderAt(<FindSlotPage />, '/sessions/slots');
    const header = screen.getByRole('heading', { level: 1, name: 'Find a slot' }).closest('header');
    if (header === null) throw new Error('no page header');
    expect(header.classList.contains('fixed')).toBe(true);
    expect(within(header).getByRole('link', { name: 'Sessions' }).getAttribute('href')).toBe(
      '/sessions',
    );
    const slots = await screen.findByRole('list', { name: 'Next free slots' });
    expect(within(slots).getAllByRole('listitem')).toHaveLength(SLOTS.length);
    expect(screen.queryByText('Without Bo, who has no calendar')).toBeNull();
    fireEvent.click(within(header).getByRole('button', { name: '1 calendar is missing' }));
    const missing = screen.getByRole('dialog', { name: '1 calendar is missing' });
    const [sentence] = within(missing).getAllByRole('listitem');
    expect(sentence?.textContent).toBe('Without Bo, who has no calendar');
  });

  it('shows no slot as free while it cannot say who was left out', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/members'
          ? jsonResponse({ error: 'refused' }, 400)
          : answerApi(request),
      ),
    );
    await renderAt(<FindSlotPage />, '/sessions/slots');
    await waitFor(() => expect(screen.queryByText('Loading…')).toBeNull());
    expect(screen.queryByRole('list', { name: 'Next free slots' })).toBeNull();
  });

  it('reads the slots again on demand when their first reading failed', async () => {
    let areSlotsRefused = true;
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        areSlotsRefused && new URL(request.url).pathname === '/api/free-slots'
          ? jsonResponse({ error: 'unexpected-failure' }, 500)
          : answerApi(request),
      ),
    );
    await renderAt(
      <>
        <FailureNotice />
        <FindSlotPage />
      </>,
      '/sessions/slots',
    );
    const retry = await screen.findByRole('button', { name: 'Try again' });
    areSlotsRefused = false;
    fireEvent.click(retry);
    const slots = await screen.findByRole('list', { name: 'Next free slots' });
    expect(within(slots).getAllByRole('listitem')).toHaveLength(SLOTS.length);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('offers a secondary subscription to the band calendar in its header', async () => {
    await renderAt(<FindSlotPage />, '/sessions/slots');
    const header = screen.getByRole('heading', { level: 1, name: 'Find a slot' }).closest('header');
    if (header === null) throw new Error('no page header');
    const subscribe = within(header).getByRole('link', { name: 'Subscribe to the band calendar' });
    expect(subscribe.getAttribute('href')).toBe(bandCalendarSubscribeAddress(BAND_CALENDAR_ID));
    expect(subscribe.getAttribute('data-variant')).toBe('secondary');
  });

  it('books a practice on a slot from the new session sheet', async () => {
    await renderAt(<FindSlotPage />, '/sessions/slots');
    const slots = await screen.findByRole('list', { name: 'Next free slots' });
    const [firstBooking] = within(slots).getAllByRole('button', { name: /^Book a practice/ });
    if (firstBooking === undefined) throw new Error('no slot to book');
    fireEvent.click(firstBooking);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
