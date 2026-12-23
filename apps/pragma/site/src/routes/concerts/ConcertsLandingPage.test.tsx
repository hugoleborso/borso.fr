import { dehydrate, hydrate, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BREAKPOINT_BELOW_LG } from '../../components/molecules/media-query-matching.hook';
import { stubLayout } from '../../components/molecules/layout.test-utils';
import { concertRegistrationKeys } from '../../lib/queries/concert-registrations.queries';
import { isQueryPersisted } from '../../lib/queries/persisted-query.core';
import { ConcertsLandingPage } from './ConcertsLandingPage';

const A_CONCERT = 'aaaaaaaa-1111-4111-8111-111111111111';
const A_MEMBER = 'bbbbbbbb-2222-4222-8222-222222222222';
const A_REGISTRATION = 'cccccccc-3333-4333-8333-333333333333';
const LATER_CONCERT = 'dddddddd-4444-4444-8444-444444444444';
const NEXT_CONCERT = {
  sessionId: A_CONCERT,
  date: '2026-11-28T20:30:00.000Z',
  venue: 'Le Pop-Up du Label',
  message: 'Entrée libre\nVenez tôt',
  posterUrl: null,
  prize: { label: '3 beers to win', icon: 'beer' },
};
const UPCOMING = {
  concerts: [
    NEXT_CONCERT,
    { ...NEXT_CONCERT, sessionId: LATER_CONCERT, venue: 'Le Grand Mix', prize: null },
  ],
};
const MEMBERS = { members: [{ id: A_MEMBER, firstName: 'Hugo', color: '#3a9b9b' }] };
const A_TRACK = { deezerTrackId: 'dz-7923756', title: 'Valerie', artist: 'Mark Ronson' };

const activeStubs: FetchStub[] = [];

function isRegistrationPost(request: Request): boolean {
  return request.method === 'POST' && request.url.includes('/registrations');
}

function isRegistrationCheck(request: Request): boolean {
  return request.method === 'GET' && request.url.includes('/concert-registrations/registrations/');
}

function renderPage(
  answerSignUp: (request: Request) => Promise<Response>,
  upcoming: unknown = UPCOMING,
  checkStatus = 200,
  queryClient = createIsolatedQueryClient(),
): FetchStub {
  const fetchStub = stubFetch(async (request) => {
    if (isRegistrationPost(request)) return await answerSignUp(request);
    if (isRegistrationCheck(request)) {
      return jsonResponse({ registrationId: A_REGISTRATION }, checkStatus);
    }
    if (request.method === 'PATCH') {
      return jsonResponse({ registration: { comingForMemberId: A_MEMBER, wishedSong: null } });
    }
    if (request.url.includes('/members')) return jsonResponse(MEMBERS);
    if (request.url.includes('/audience/search')) return jsonResponse({ hits: [A_TRACK] });
    return jsonResponse(upcoming);
  });
  activeStubs.push(fetchStub);
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ConcertsLandingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchStub;
}

async function fillAndConfirm(firstName: string, email: string): Promise<void> {
  fireEvent.change(await screen.findByLabelText('First name'), { target: { value: firstName } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  await waitFor(() => {
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveProperty('disabled', false);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}

async function signUp(email = 'lea@example.com'): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: "I'll be there!" }));
  await fillAndConfirm('Léa', email);
}

const MATCHES_BELOW_LG = { phone: true, wide: false } as const;

function stubScreenWidth(width: keyof typeof MATCHES_BELOW_LG): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === BREAKPOINT_BELOW_LG && MATCHES_BELOW_LG[width],
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function selectMessagePart(message: HTMLElement): HTMLElement {
  const part = message.parentElement?.parentElement;
  if (part === null || part === undefined)
    throw new Error('the message has no part of its own on the ticket');
  return part;
}

// @FollowsBlueprint test-component-render
describe('the public concert sign-up page', () => {
  beforeEach(() => {
    localStorage.clear();
    stubScreenWidth('wide');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it('shows only the next concert, its venue as a map search, its message and its prize, and no way to the members area', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)));
    const venue = await screen.findByRole('link', { name: 'Le Pop-Up du Label' });
    expect(venue.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Le+Pop-Up+du+Label',
    );
    expect(screen.queryByText('Le Grand Mix')).toBeNull();
    expect(screen.getByText(/Entrée libre/).classList.contains('whitespace-pre-line')).toBe(true);
    expect(selectMessagePart(screen.getByText(/Entrée libre/)).className).not.toContain(
      'order-last',
    );
    expect(screen.getByText('3 beers to win')).toBeTruthy();
    expect(screen.getByText('28')).toBeTruthy();
    expect(screen.getByText('November')).toBeTruthy();
    expect(screen.getByText('Saturday')).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('opens a calendar menu offering Google Calendar in a new tab and the calendar file in place', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)));
    const user = userEvent.setup();
    const trigger = await screen.findByRole('button', { name: 'Add to my calendar' });
    expect(trigger.getAttribute('title')).toBe('Add to my calendar');
    await user.click(trigger);
    const [google, file] = screen.getAllByRole('menuitem');
    expect(google?.textContent).toBe('Google Calendar');
    expect(google?.getAttribute('href')).toMatch(
      /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&/,
    );
    expect(google?.getAttribute('target')).toBe('_blank');
    expect(file?.textContent).toBe('Calendar file (.ics)');
    expect(file?.getAttribute('href')).toBe(
      `/api/concert-registrations/concerts/${NEXT_CONCERT.sessionId}/calendar`,
    );
    expect(file?.getAttribute('target')).toBeNull();
  });

  it('writes a venue and a prize past 40 characters smaller, so the sign-up button stays on the ticket', async () => {
    const venue = 'La Cave à Musique du Faubourg Saint-Antoine et ses Jardins';
    const prize = 'Three beers, a poster and two tickets for the next concert';
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, venue, prize: { label: prize, icon: 'beer' } }],
    });
    const link = await screen.findByRole('link', { name: venue });
    expect(link.classList.contains('ticket-split:text-ticket-venue-wide')).toBe(true);
    expect(link.className).not.toContain('text-ticket-venue-giant');
    expect(screen.getByText(prize).classList.contains('text-ticket-prize')).toBe(false);
  });

  it('shows the lines of a long message that fit, on a page that stays still, and opens it whole', async () => {
    const restoreLayout = stubLayout({ clientHeight: 138, scrollHeight: 672 });
    try {
      renderPage(() => Promise.resolve(jsonResponse({}, 500)));
      const message = await screen.findByText(/Entrée libre/);
      expect(message.classList.contains('overflow-hidden')).toBe(true);
      expect(message.closest('main')?.classList.contains('h-svh')).toBe(true);
      expect(message.closest('article')?.classList.contains('max-h-full')).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Read it all: A word from the band' }));
      const viewer = screen.getByRole('dialog', { name: 'A word from the band' });
      expect(within(viewer).getByText(/Entrée libre/)).toBeTruthy();
    } finally {
      restoreLayout();
    }
  });

  it("links to the band's Instagram in a new tab", async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)));
    const instagram = await screen.findByRole('link', { name: 'pragma on Instagram' });
    expect(instagram.getAttribute('href')).toBe('https://www.instagram.com/pragma.musik/');
    expect(instagram.getAttribute('target')).toBe('_blank');
  });

  it('moves the message after the prize coupon on a stacked ticket, on two lines, only when the concert has a poster', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, posterUrl: 'https://cdn.example/poster.png' }],
    });
    const message = await screen.findByText(/Entrée libre/);
    expect(selectMessagePart(message).className).toContain('ticket-stacked:order-last');
    expect(message.classList.contains('line-clamp-2')).toBe(true);
  });

  it('gives a stacked poster the room left on the ticket and never more, and keeps every other part whole', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, posterUrl: 'https://cdn.example/poster.png' }],
    });
    const poster = await screen.findByAltText(/Le Pop-Up du Label/);
    const ticket = poster.closest('article');
    expect(ticket?.classList.contains('ticket-stacked:min-h-0')).toBe(true);
    expect(ticket?.classList.contains('ticket-stacked:max-h-full')).toBe(true);
    expect(poster.classList.contains('ticket-stacked:min-h-0')).toBe(true);
    expect(poster.classList.contains('ticket-stacked:object-contain')).toBe(true);
    expect(poster.parentElement?.classList.contains('overflow-hidden')).toBe(true);
    expect(selectMessagePart(screen.getByText(/Entrée libre/)).className).not.toContain('min-h-0');
  });

  it('keeps the split poster as tall as its ticket, beside the details', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, posterUrl: 'https://cdn.example/poster.png' }],
    });
    const poster = await screen.findByAltText(/Le Pop-Up du Label/);
    const ticket = poster.closest('article');
    expect(ticket?.dataset.ticketSplit).toBe('lg');
    expect(ticket?.className).toContain('ticket-split:grid-cols-[auto_28rem]');
    expect(poster.className).toContain('aspect-[auto_210/297]');
    expect(poster.classList.contains('ticket-split:h-full')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Enlarge the poster' })).toBeNull();
  });

  it.each([
    { language: 'en', open: 'Enlarge the poster', name: /^Poster of the gig/, close: 'Close' },
    { language: 'fr', open: "Agrandir l'affiche", name: /^Affiche du concert/, close: 'Fermer' },
  ])(
    'opens the poster alone on a tap and closes it again, in $language',
    async ({ language, open, name, close }) => {
      stubScreenWidth('phone');
      await i18next.changeLanguage(language);
      try {
        const posterUrl = 'https://cdn.example/poster.png';
        renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
          concerts: [{ ...NEXT_CONCERT, posterUrl }],
        });
        fireEvent.click(await screen.findByRole('button', { name: open }));
        const viewer = screen.getByRole('dialog', { name });
        expect(within(viewer).getByRole('img').getAttribute('src')).toBe(posterUrl);
        expect(within(viewer).queryByText(/Entrée libre/)).toBeNull();
        fireEvent.click(within(viewer).getByRole('button', { name: close }));
        await waitFor(() => {
          expect(screen.queryByRole('dialog')).toBeNull();
        });
      } finally {
        await i18next.changeLanguage('en');
      }
    },
  );

  it('keeps the side-by-side ticket from 768 px when the concert has no poster', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, posterUrl: null }],
    });
    const venue = await screen.findByRole('link', { name: 'Le Pop-Up du Label' });
    expect(venue.closest('article')?.dataset.ticketSplit).toBe('md');
    expect(venue.className).toContain('ticket-split:lg:text-ticket-venue-giant');
  });

  it('shrinks the poster layout hour with a narrow phone and lets it wrap under the date rather than leave the ticket', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, posterUrl: 'https://cdn.example/poster.png' }],
    });
    const hour = await screen.findByText(/\d{1,2}(:| h )\d{2}/);
    expect(hour.className).toContain('ticket-stacked:text-ticket-hour-fluid');
    expect(hour.parentElement?.className).toContain('flex-wrap');
  });

  it('shows no prize coupon when the concert has none', async () => {
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), {
      concerts: [{ ...NEXT_CONCERT, prize: null, message: null }],
    });
    expect(await screen.findByRole('link', { name: 'Le Pop-Up du Label' })).toBeTruthy();
    expect(screen.queryByText('3 beers to win')).toBeNull();
  });

  it('says so when no concert is ahead', async () => {
    activeStubs.push(stubFetch(() => Promise.resolve(jsonResponse({ concerts: [] }))));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <MemoryRouter>
          <ConcertsLandingPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/No gig planned yet/)).toBeTruthy();
  });

  it('shows the tuning screen while the sign-up is on its way', async () => {
    const answer = deferred<Response>();
    renderPage(() => answer.promise);
    await signUp();
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Tuning up…');
    });
    answer.resolve(jsonResponse({ registrationId: A_REGISTRATION, editToken: 'token-1' }, 201));
    expect(await screen.findByText('Signed up')).toBeTruthy();
  });

  it('signs up, remembers it in the browser, and asks no follow-up question', async () => {
    const fetchStub = renderPage((request) => {
      expect(request.url).toContain(
        `/api/concert-registrations/concerts/${A_CONCERT}/registrations`,
      );
      return Promise.resolve(
        jsonResponse({ registrationId: A_REGISTRATION, editToken: 'token-1' }, 201),
      );
    });
    await signUp(' Lea@Example.com ');
    expect(await screen.findByText('Signed up')).toBeTruthy();
    expect(localStorage.getItem(`pragma.registration.${A_CONCERT}`)).toContain('token-1');
    const sent: unknown = await fetchStub.calls.find(isRegistrationPost)?.clone().json();
    expect(sent).toStrictEqual({ firstName: 'Léa', email: 'lea@example.com' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(screen.queryByText('Who in the band are you coming to support?')).toBeNull();
    expect(fetchStub.calls.filter((call) => call.method === 'PATCH')).toEqual([]);
  });

  it('says the email is already signed up when the server refuses a second one', async () => {
    renderPage(() => Promise.resolve(jsonResponse({ error: 'already-registered' }, 409)));
    await signUp();
    expect(await screen.findByText('This email is already signed up for this gig')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: /Le Pop-Up du Label/ })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('First name').value).toBe('Léa');
    expect(screen.queryByText('Signed up')).toBeNull();
  });

  it('asks for a real email under the field when the address is a throwaway one', async () => {
    renderPage(() => Promise.resolve(jsonResponse({ error: 'disposable-email' }, 422)));
    await signUp('x@yopmail.com');
    const refusal = await screen.findByText(/Throwaway addresses can't enter the draw/);
    expect(screen.getByLabelText('Email').getAttribute('aria-describedby')).toBe(refusal.id);
  });

  it('shows a concert already signed up for in this browser as done', async () => {
    localStorage.setItem(
      `pragma.registration.${A_CONCERT}`,
      JSON.stringify({ registrationId: A_REGISTRATION, editToken: 'token-1' }),
    );
    renderPage(() => Promise.resolve(jsonResponse({}, 500)));
    expect(await screen.findByText('Signed up')).toBeTruthy();
    expect(screen.queryByRole('button', { name: "I'll be there!" })).toBeNull();
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add to my calendar' })).toBeTruthy();
  });

  it('offers the sign-up again when the band removed the registration this browser remembers', async () => {
    localStorage.setItem(
      `pragma.registration.${A_CONCERT}`,
      JSON.stringify({ registrationId: A_REGISTRATION, editToken: 'token-1' }),
    );
    const fetchStub = renderPage(() => Promise.resolve(jsonResponse({}, 500)), UPCOMING, 404);
    expect(await screen.findByRole('button', { name: "I'll be there!" })).toBeTruthy();
    expect(screen.queryByText('Signed up')).toBeNull();
    expect(localStorage.getItem(`pragma.registration.${A_CONCERT}`)).toBeNull();
    const check = fetchStub.calls.find(isRegistrationCheck);
    expect(check?.headers.get('x-registration-token')).toBe('token-1');
  });

  it('checks the remembered registration again on the next visit, after an earlier visit found it standing', async () => {
    localStorage.setItem(
      `pragma.registration.${A_CONCERT}`,
      JSON.stringify({ registrationId: A_REGISTRATION, editToken: 'token-1' }),
    );
    const firstVisit = createIsolatedQueryClient();
    renderPage(() => Promise.resolve(jsonResponse({}, 500)), UPCOMING, 200, firstVisit);
    await waitFor(() => {
      expect(firstVisit.getQueryData(concertRegistrationKeys.remembered(A_REGISTRATION))).toEqual({
        isStanding: true,
      });
    });
    const savedOnThePhone = dehydrate(firstVisit, { shouldDehydrateQuery: isQueryPersisted });
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();

    const nextVisit = createIsolatedQueryClient();
    hydrate(nextVisit, savedOnThePhone);
    const fetchStub = renderPage(
      () => Promise.resolve(jsonResponse({}, 500)),
      UPCOMING,
      404,
      nextVisit,
    );

    expect(await screen.findByRole('button', { name: "I'll be there!" })).toBeTruthy();
    expect(fetchStub.calls.some(isRegistrationCheck)).toBe(true);
    expect(localStorage.getItem(`pragma.registration.${A_CONCERT}`)).toBeNull();
  });

  it('keeps a remembered registration signed up when its check is refused for another reason', async () => {
    localStorage.setItem(
      `pragma.registration.${A_CONCERT}`,
      JSON.stringify({ registrationId: A_REGISTRATION, editToken: 'token-1' }),
    );
    const fetchStub = renderPage(() => Promise.resolve(jsonResponse({}, 500)), UPCOMING, 403);
    await waitFor(() => {
      expect(fetchStub.calls.some(isRegistrationCheck)).toBe(true);
    });
    expect(await screen.findByText('Signed up')).toBeTruthy();
    expect(localStorage.getItem(`pragma.registration.${A_CONCERT}`)).not.toBeNull();
  });

  it('offers the sign-up for a next concert the browser never signed up for, once the remembered list refreshes', async () => {
    localStorage.setItem(
      `pragma.registration.${A_CONCERT}`,
      JSON.stringify({ registrationId: A_REGISTRATION, editToken: 'token-1' }),
    );
    const laterConcertOnly = {
      concerts: [{ ...NEXT_CONCERT, sessionId: LATER_CONCERT, venue: 'Le Grand Mix' }],
    };
    activeStubs.push(stubFetch(() => Promise.resolve(jsonResponse(laterConcertOnly))));
    const queryClient = createIsolatedQueryClient();
    queryClient.setQueryData(concertRegistrationKeys.upcoming(), UPCOMING);
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ConcertsLandingPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Signed up')).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Le Grand Mix' })).toBeTruthy();
    expect(screen.getByRole('button', { name: "I'll be there!" })).toBeTruthy();
    expect(screen.queryByText('Signed up')).toBeNull();
  });

  it('signs up a friend from the same browser and keeps the first sign-up remembered', async () => {
    const stored = JSON.stringify({ registrationId: A_REGISTRATION, editToken: 'token-1' });
    localStorage.setItem(`pragma.registration.${A_CONCERT}`, stored);
    const fetchStub = renderPage(() =>
      Promise.resolve(jsonResponse({ registrationId: A_MEMBER, editToken: 'token-2' }, 201)),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Sign up a friend' }));
    await fillAndConfirm('Max', 'max@example.com');
    await waitFor(() => {
      expect(fetchStub.calls.some(isRegistrationPost)).toBe(true);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(localStorage.getItem(`pragma.registration.${A_CONCERT}`)).toBe(stored);
  });

  it('closes the sign-up sheet without sending anything', async () => {
    const fetchStub = renderPage(() => Promise.resolve(jsonResponse({}, 500)));
    fireEvent.click(await screen.findByRole('button', { name: "I'll be there!" }));
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(fetchStub.calls.filter(isRegistrationPost)).toEqual([]);
  });

  it('sends the installed app to the members area, where it opened before the ERP moved to /app', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
    renderInstalledAppAtHome();
    expect(await screen.findByText('members area')).toBeTruthy();
    expect(screen.queryByRole('button', { name: "I'll be there!" })).toBeNull();
  });
});

function renderInstalledAppAtHome(): void {
  activeStubs.push(stubFetch(() => Promise.resolve(jsonResponse(UPCOMING))));
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<ConcertsLandingPage />} />
          <Route path="/app" element={<p>members area</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
