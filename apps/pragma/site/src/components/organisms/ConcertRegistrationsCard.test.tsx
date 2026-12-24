// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  stubFetch,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { ConcertRegistrationsCard } from './ConcertRegistrationsCard';

const A_CONCERT = 'aaaaaaaa-1111-4111-8111-111111111111';

interface StoredRegistration {
  readonly id: string;
  readonly [field: string]: unknown;
}

const activeStubs: FetchStub[] = [];

const LEA = {
  id: 'cccccccc-3333-4333-8333-333333333333',
  firstName: 'Léa',
  email: 'lea@example.com',
  registeredAt: '2026-11-20T18:00:00.000Z',
  drawnAt: null,
  comingFor: null,
  wishedSong: null,
};
const MAX = {
  ...LEA,
  id: 'dddddddd-4444-4444-8444-444444444444',
  firstName: 'Max',
  email: 'max@example.com',
};

const ZOE = {
  ...LEA,
  id: 'eeeeeeee-5555-4555-8555-555555555555',
  firstName: 'Zoé',
  email: 'zoe@example.com',
};
const DRAWN_AT = '2026-12-17T21:00:00.000Z';

const REMOVAL_NOT_CONFIRMED = 'Removal not confirmed. Look at the list before trying again.';

function winning<Registration extends object>(registration: Registration) {
  return { ...registration, drawnAt: DRAWN_AT };
}

function answerRemovalWith(status: number): (request: Request) => Promise<Response> {
  return () => Promise.resolve(new Response(null, { status }));
}

function renderPanel(
  registrations: readonly StoredRegistration[] = [],
  answerRemoval = answerRemovalWith(204),
  pinnedArea: HTMLElement | null = null,
  answerDraw: () => Response = () => jsonResponse({ registrations }),
): FetchStub {
  let stored = registrations;
  const fetchStub = stubFetch(async (request) => {
    if (request.method === 'POST') return answerDraw();
    if (request.method !== 'DELETE') return jsonResponse({ registrations: stored });
    const answer = await answerRemoval(request);
    if (answer.status < 500) stored = stored.filter(({ id }) => !request.url.endsWith(id));
    return answer;
  });
  activeStubs.push(fetchStub);
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <FailureNotice />
      <ConcertRegistrationsCard sessionId={A_CONCERT} pinnedArea={pinnedArea} />
    </QueryClientProvider>,
  );
  return fetchStub;
}

function renderDrawing(
  registrations: readonly StoredRegistration[],
  answerDraw: () => Response,
): FetchStub {
  return renderPanel(registrations, undefined, null, answerDraw);
}

function renderDrawSavedBefore(
  before: readonly unknown[],
  after: readonly unknown[],
  answerDraw: () => Promise<Response>,
): void {
  let stored = before;
  const stub = stubFetch((request) => {
    if (request.method !== 'POST') return Promise.resolve(jsonResponse({ registrations: stored }));
    stored = after;
    return answerDraw();
  });
  activeStubs.push(stub);
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <ConcertRegistrationsCard sessionId={A_CONCERT} pinnedArea={null} />
    </QueryClientProvider>,
  );
}

function drawAnswering(registrations: readonly unknown[]): () => Response {
  return () => jsonResponse({ registrations });
}

function rowOf(email: string): HTMLElement {
  const row = screen.getByText(email).closest('li');
  if (row === null) throw new Error(`no row holds ${email}`);
  return row;
}

async function clickDraw(): Promise<void> {
  const button = await screen.findByRole('button', { name: 'Draw 3 winners' });
  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
  fireEvent.click(button);
}

function listedEmails(): readonly string[] {
  return screen.getAllByText(/@example\.com$/).map((address) => address.textContent);
}

async function sentDraws(stub: FetchStub): Promise<readonly unknown[]> {
  return await Promise.all(
    stub.calls
      .filter(({ method }) => method === 'POST')
      .map(async (request): Promise<unknown> => await request.clone().json()),
  );
}

async function confirmRemovalOf(firstName: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: `Remove ${firstName}` }));
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' }));
}

// @FollowsBlueprint test-component-render
describe('the sign-ups tab of a concert', () => {
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it('says nobody signed up and offers no search when the list is empty', async () => {
    renderPanel();
    expect(await screen.findByText('Nobody has signed up yet.')).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('filters the list by first name or email, and says when nobody matches', async () => {
    renderPanel([LEA, MAX]);
    const search = await screen.findByRole('searchbox', {
      name: 'Name or email',
    });
    await screen.findByText('max@example.com');
    fireEvent.change(search, { target: { value: 'lea' } });
    const list = screen.getByRole('list', { name: 'Signed-up people' });
    expect(within(list).getByText('lea@example.com')).toBeTruthy();
    expect(within(list).queryByText('max@example.com')).toBeNull();

    fireEvent.change(search, { target: { value: ' zoe ' } });
    expect(screen.getByText('Nobody matches “zoe”.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('pins the search, the winners filter and the draw button in the area it is given, the list apart', async () => {
    const area = document.createElement('div');
    document.body.append(area);
    renderPanel([winning(LEA), MAX], undefined, area);
    await within(area).findByRole('searchbox');
    expect(within(area).getByRole('button', { name: 'Draw 3 winners' })).toBeTruthy();
    expect(within(area).getByRole('button', { name: /^Winners/ })).toBeTruthy();
    expect(within(area).queryByRole('list', { name: 'Signed-up people' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Signed-up people' })).toBeTruthy();
    area.remove();
  });

  it('tags the winners a page opens on, beside their name, with their whole address', async () => {
    renderPanel([winning(LEA), MAX]);
    const address = await screen.findByText('lea@example.com');
    expect(address.innerHTML).toBe('lea<wbr>@example.<wbr>com<wbr>');
    expect(within(rowOf('lea@example.com')).getByText('Winner')).toBeTruthy();
    expect(within(rowOf('max@example.com')).queryByText('Winner')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('offers no winners filter on a concert without a winner', async () => {
    renderPanel([LEA, MAX]);
    await screen.findByText('max@example.com');
    expect(screen.queryByRole('button', { name: /^Winners/ })).toBeNull();
  });

  it('filters the list on the winners, searches inside them, and shows everyone again', async () => {
    renderPanel([winning(LEA), MAX, winning(ZOE)]);
    const filter = await screen.findByRole('button', { name: /^Winners\s*2$/ });
    expect(filter.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(filter);
    expect(filter.getAttribute('aria-pressed')).toBe('true');
    expect(listedEmails()).toEqual(['lea@example.com', 'zoe@example.com']);

    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'zoe' } });
    expect(listedEmails()).toEqual(['zoe@example.com']);
    fireEvent.change(search, { target: { value: 'max' } });
    expect(screen.getByText('Nobody matches “max”.')).toBeTruthy();

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(filter);
    expect(listedEmails()).toHaveLength(3);
  });

  it('draws on the server without asking, then shows the winners alone, whatever was searched', async () => {
    const stub = renderDrawing([LEA, MAX, ZOE], drawAnswering([winning(LEA), MAX, winning(ZOE)]));
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'max' } });
    await clickDraw();
    const filter = await screen.findByRole('button', { name: /^Winners\s*2$/ });
    await waitFor(() => expect(filter.getAttribute('aria-pressed')).toBe('true'));
    expect(listedEmails()).toEqual(['lea@example.com', 'zoe@example.com']);
    expect(await sentDraws(stub)).toEqual([{ replacesWinners: false }]);
    expect(stub.calls.find(({ method }) => method === 'POST')?.url).toContain(
      `/api/concert-registrations/concerts/${A_CONCERT}/registrations/draw`,
    );
  });

  it('asks before a second draw, sends nothing when cancelled, and replaces the winners once confirmed', async () => {
    const stub = renderDrawing([winning(LEA), MAX], drawAnswering([LEA, winning(MAX)]));
    await screen.findByText('lea@example.com');
    await clickDraw();
    const question = 'The current winners lose their place.';
    expect(within(screen.getByRole('alertdialog')).getByText(question)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await sentDraws(stub)).toEqual([]);

    await clickDraw();
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Draw again' }),
    );
    await waitFor(() => expect(listedEmails()).toEqual(['max@example.com']));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await sentDraws(stub)).toEqual([{ replacesWinners: true }]);
  });

  it('shows the winners another member drew meanwhile, and says the draw was already made', async () => {
    renderDrawSavedBefore([LEA, MAX], [LEA, winning(MAX)], () =>
      Promise.resolve(jsonResponse({ error: 'already-drawn' }, 409)),
    );
    await screen.findByText('max@example.com');
    await clickDraw();
    expect((await screen.findByRole('alert')).textContent).toBe('The draw was already made.');
    await waitFor(() => expect(listedEmails()).toEqual(['max@example.com']));
  });

  it('tags the winners the server saved when the answer of the draw is lost', async () => {
    renderDrawSavedBefore([winning(LEA), MAX], [LEA, winning(MAX)], () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    await screen.findByText('max@example.com');
    await clickDraw();
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Draw again' }),
    );
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Draw not confirmed. Look at the winners before trying again.',
    );
    await waitFor(() =>
      expect(within(rowOf('max@example.com')).queryByText('Winner')).not.toBeNull(),
    );
    expect(within(rowOf('lea@example.com')).queryByText('Winner')).toBeNull();
  });

  it.each([
    [
      'lost',
      () => Promise.reject(new TypeError('Failed to fetch')),
      'Draw not confirmed. Look at the winners before trying again.',
    ],
    [
      'refused',
      () => Promise.resolve(jsonResponse({ error: 'already-drawn' }, 409)),
      'The draw was already made.',
    ],
  ])('says a draw was %s before the list is read again', async (_name, answerDraw, message) => {
    let hasDrawn = false;
    const readAfterDraw = vi.fn(() => deferred<Response>().promise);
    const stub = stubFetch((request) => {
      if (request.method === 'POST') {
        hasDrawn = true;
        return answerDraw();
      }
      return hasDrawn
        ? readAfterDraw()
        : Promise.resolve(jsonResponse({ registrations: [LEA, MAX] }));
    });
    activeStubs.push(stub);
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <ConcertRegistrationsCard sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>,
    );
    await screen.findByText('max@example.com');
    await clickDraw();
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(readAfterDraw).toHaveBeenCalled();
  });

  it('says a failed draw is not confirmed, and leaves the list as it was', async () => {
    renderDrawing([winning(LEA), MAX], () => new Response(null, { status: 500 }));
    await screen.findByText('max@example.com');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'max' } });
    await clickDraw();
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Draw again' }),
    );
    expect(
      await screen.findByText('Draw not confirmed. Look at the winners before trying again.'),
    ).toBeTruthy();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(listedEmails()).toEqual(['max@example.com']);
    expect(screen.getByRole('button', { name: /^Winners\s*1$/ }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('removes a registration once confirmed, so it leaves the list', async () => {
    const fetchStub = renderPanel([LEA, MAX]);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Léa' }));
    expect(screen.getByText(/^Remove Léa \(lea\u200B@example\.\u200Bcom\)\?$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(fetchStub.calls.some((call) => call.method === 'DELETE')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Léa' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' }),
    );
    await waitFor(() => {
      expect(screen.queryByText('lea@example.com')).toBeNull();
    });
    const removal = fetchStub.calls.find((call) => call.method === 'DELETE');
    expect(removal?.url).toContain(
      `/api/concert-registrations/concerts/${A_CONCERT}/registrations/${LEA.id}`,
    );
  });

  it('says the song stays when the person to remove wished for one', async () => {
    renderPanel([{ ...LEA, wishedSong: { title: 'Helpless', artist: 'Neil Young' } }]);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Léa' }));
    expect(
      within(screen.getByRole('alertdialog')).getByText(/\)\? Their song stays\.$/),
    ).toBeTruthy();
  });

  it('puts a registration back and says so when the removal fails', async () => {
    renderPanel([LEA], answerRemovalWith(500));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Léa' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' }),
    );
    expect(await screen.findByText(REMOVAL_NOT_CONFIRMED)).toBeTruthy();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByText('lea@example.com')).toBeTruthy();
    await clickDraw();
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('takes a sign-up off the list when it was removed and only the answer was lost', async () => {
    let stored = [LEA, MAX];
    activeStubs.push(
      stubFetch((request) => {
        if (request.method === 'GET')
          return Promise.resolve(jsonResponse({ registrations: stored }));
        stored = [MAX];
        return Promise.reject(new TypeError('Failed to fetch'));
      }),
    );
    const pinnedArea = document.body.appendChild(document.createElement('div'));
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <ConcertRegistrationsCard sessionId={A_CONCERT} pinnedArea={pinnedArea} />
      </QueryClientProvider>,
    );
    await confirmRemovalOf('Léa');
    expect((await within(pinnedArea).findByRole('alert')).textContent).toBe(REMOVAL_NOT_CONFIRMED);
    await waitFor(() => expect(listedEmails()).toEqual(['max@example.com']));
    pinnedArea.remove();
  });

  it('counts a sign-up already gone from the server as removed', async () => {
    renderPanel([LEA, MAX], answerRemovalWith(404));
    await confirmRemovalOf('Léa');
    await waitFor(() => expect(listedEmails()).toEqual(['max@example.com']));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('waits for the answer to a removal before it takes another one or a draw', async () => {
    const leaRemoval = deferred<Response>();
    renderPanel([LEA, MAX], async () => await leaRemoval.promise);
    await confirmRemovalOf('Léa');
    const removeMax = screen.getByRole('button', { name: 'Remove Max' });
    const drawButton = screen.getByRole('button', { name: 'Draw 3 winners' });
    await waitFor(() => expect(removeMax.hasAttribute('disabled')).toBe(true));
    expect(drawButton.hasAttribute('disabled')).toBe(true);
    leaRemoval.resolve(new Response(null, { status: 500 }));
    expect((await screen.findByRole('alert')).textContent).toBe(REMOVAL_NOT_CONFIRMED);
    expect(screen.getByRole('button', { name: 'Remove Max' }).hasAttribute('disabled')).toBe(false);
    expect(drawButton.hasAttribute('disabled')).toBe(false);
  });

  it('waits for the answer to a draw before it takes a removal or another draw', async () => {
    const answer = deferred<Response>();
    renderDrawSavedBefore([LEA, MAX], [winning(LEA), MAX], async () => await answer.promise);
    await clickDraw();
    const removeMax = screen.getByRole('button', { name: 'Remove Max' });
    await waitFor(() => expect(removeMax.hasAttribute('disabled')).toBe(true));
    const drawButton = screen.getByRole('button', { name: 'Draw 3 winners' });
    expect(drawButton.hasAttribute('disabled')).toBe(true);
    answer.resolve(new Response(null, { status: 500 }));
    await waitFor(() => expect(removeMax.hasAttribute('disabled')).toBe(false));
  });

  it('still waits for a removal when the tab was left and opened again', async () => {
    const leaRemoval = deferred<Response>();
    activeStubs.push(
      stubFetch(async (request) =>
        request.method === 'DELETE'
          ? await leaRemoval.promise
          : jsonResponse({ registrations: [LEA, MAX] }),
      ),
    );
    const card = (visit: string) => (
      <QueryClientProvider client={queryClient}>
        <ConcertRegistrationsCard key={visit} sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>
    );
    const queryClient = createIsolatedQueryClient();
    const { rerender } = render(card('first'));
    await confirmRemovalOf('Léa');
    rerender(card('second'));
    const removeMax = await screen.findByRole('button', { name: 'Remove Max' });
    expect(removeMax.hasAttribute('disabled')).toBe(true);
    leaRemoval.resolve(new Response(null, { status: 204 }));
    await waitFor(() => expect(removeMax.hasAttribute('disabled')).toBe(false));
  });

  it('reads the list again after a removal, so an earlier one whose answer was lost shows', async () => {
    let stored = [LEA, MAX, ZOE];
    let hasLostAnAnswer = false;
    const secondRead = deferred<Response>();
    let readCount = 0;
    activeStubs.push(
      stubFetch(async (request) => {
        if (request.method === 'GET') {
          readCount += 1;
          return readCount === 2
            ? await secondRead.promise
            : jsonResponse({ registrations: stored });
        }
        stored = stored.filter(({ id }) => !request.url.endsWith(id));
        if (hasLostAnAnswer) return new Response(null, { status: 204 });
        hasLostAnAnswer = true;
        throw new TypeError('Failed to fetch');
      }),
    );
    render(
      <QueryClientProvider client={createIsolatedQueryClient()}>
        <ConcertRegistrationsCard sessionId={A_CONCERT} pinnedArea={null} />
      </QueryClientProvider>,
    );
    await confirmRemovalOf('Léa');
    await screen.findByRole('alert');
    expect(screen.getByText('lea@example.com')).toBeTruthy();
    await confirmRemovalOf('Max');
    await waitFor(() => expect(listedEmails()).toEqual(['zoe@example.com']));
  });

  it('takes a removed sign-up off the winners, and shows everyone again once none is left', async () => {
    renderPanel([winning(LEA), winning(MAX), ZOE]);
    fireEvent.click(await screen.findByRole('button', { name: /^Winners\s*2$/ }));
    await confirmRemovalOf('Léa');
    await screen.findByRole('button', { name: /^Winners\s*1$/ });
    expect(listedEmails()).toEqual(['max@example.com']);
    await confirmRemovalOf('Max');
    await waitFor(() => expect(listedEmails()).toEqual(['zoe@example.com']));
    expect(screen.queryByRole('button', { name: /^Winners/ })).toBeNull();
  });
});
