import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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

const activeStubs: FetchStub[] = [];

const LEA = {
  id: 'cccccccc-3333-4333-8333-333333333333',
  firstName: 'Léa',
  email: 'lea@example.com',
  registeredAt: '2026-11-20T18:00:00.000Z',
  comingFor: null,
  wishedSong: null,
};
const MAX = {
  ...LEA,
  id: 'dddddddd-4444-4444-8444-444444444444',
  firstName: 'Max',
  email: 'max@example.com',
};

function answerRemovalWith(status: number): (request: Request) => Promise<Response> {
  return () => Promise.resolve(new Response(null, { status }));
}

function renderPanel(
  registrations: readonly unknown[] = [],
  answerRemoval = answerRemovalWith(204),
  pinnedArea: HTMLElement | null = null,
): FetchStub {
  const fetchStub = stubFetch(async (request) => {
    if (request.method === 'DELETE') return await answerRemoval(request);
    return jsonResponse({ registrations });
  });
  activeStubs.push(fetchStub);
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <ConcertRegistrationsCard sessionId={A_CONCERT} pinnedArea={pinnedArea} />
    </QueryClientProvider>,
  );
  return fetchStub;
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
      name: 'First name or email',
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

  it('pins the search, the draw button and the winner in the area it is given, the list apart', async () => {
    const area = document.createElement('div');
    document.body.append(area);
    renderPanel([LEA, MAX], undefined, area);
    await within(area).findByRole('searchbox');
    fireEvent.click(within(area).getByRole('button', { name: 'Draw 3 winners' }));
    expect(within(area).getByRole('status').textContent).toContain('Léa');
    expect(within(area).queryByRole('list', { name: 'Signed-up people' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Signed-up people' })).toBeTruthy();
    area.remove();
  });

  it('wraps the winner line instead of cutting a long first name', async () => {
    const names = ['Maximilien', 'Anne-Charlotte', 'Jean-Baptiste'];
    renderPanel(names.map((firstName, index) => ({ ...LEA, id: `winner-${index}`, firstName })));
    await screen.findByText('Maximilien');
    fireEvent.click(screen.getByRole('button', { name: 'Draw 3 winners' }));
    const winnerLine = screen.getByRole('status');
    for (const name of names) expect(winnerLine.textContent).toContain(name);
    for (const cuttingClass of ['truncate', 'text-ellipsis', 'whitespace-nowrap']) {
      expect(winnerLine.classList.contains(cuttingClass)).toBe(false);
    }
    expect(winnerLine.classList.contains('break-words')).toBe(true);
  });

  it('breaks the address of a sign-up and of a winner at its signs alone', async () => {
    renderPanel([LEA]);
    const breakableAddress = 'lea<wbr>@example.<wbr>com<wbr>';
    const address = await screen.findByText('lea@example.com');
    expect(address.innerHTML).toBe(breakableAddress);
    fireEvent.click(screen.getByRole('button', { name: 'Draw 3 winners' }));
    expect(screen.getByRole('status').innerHTML).toContain(breakableAddress);
  });

  it('draws among every sign-up, whatever the search shows', async () => {
    renderPanel([LEA, MAX]);
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'max' } });
    fireEvent.click(screen.getByRole('button', { name: 'Draw 3 winners' }));
    expect(screen.getByRole('status').textContent).toContain('Léa (lea@example.com)');
  });

  it('removes a registration once confirmed, so it leaves the list and the draw', async () => {
    const fetchStub = renderPanel([LEA, MAX]);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Léa' }));
    expect(
      screen.getByText(
        /Remove Léa \(lea\u200B@example\.\u200Bcom\) from the concert and the draw\?/,
      ),
    ).toBeTruthy();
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
    fireEvent.click(screen.getByRole('button', { name: 'Draw 3 winners' }));
    expect(screen.getByRole('status').textContent).toContain('Max (max@example.com)');
    expect(screen.getByRole('status').textContent).not.toContain('Léa');
  });

  it('puts a registration back and says so when the removal fails', async () => {
    renderPanel([LEA], answerRemovalWith(500));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Léa' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' }),
    );
    expect(await screen.findByText(/The registration was not removed/)).toBeTruthy();
    expect(screen.getByText('lea@example.com')).toBeTruthy();
  });

  it('keeps a registration out of the list when its removal succeeds after an earlier one failed', async () => {
    const leaRemoval = deferred<Response>();
    const maxRemoval = deferred<Response>();
    renderPanel(
      [LEA, MAX],
      async (request) =>
        await (request.url.endsWith(LEA.id) ? leaRemoval.promise : maxRemoval.promise),
    );
    await confirmRemovalOf('Léa');
    await confirmRemovalOf('Max');
    leaRemoval.resolve(new Response(null, { status: 500 }));
    expect(await screen.findByText('lea@example.com')).toBeTruthy();
    maxRemoval.resolve(new Response(null, { status: 204 }));
    await waitFor(() => {
      expect(screen.queryByText('max@example.com')).toBeNull();
    });
    expect(screen.getByText('lea@example.com')).toBeTruthy();
  });

  it('takes a removed registration off the winners already drawn, and hides them once none is left', async () => {
    renderPanel([LEA, MAX]);
    await screen.findByText('max@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Draw 3 winners' }));
    expect(screen.getByRole('status').textContent).toContain('Léa (lea@example.com)');
    await confirmRemovalOf('Léa');
    await waitFor(() => {
      expect(screen.getByRole('status').textContent).not.toContain('Léa');
    });
    expect(screen.getByRole('status').textContent).toContain('Max (max@example.com)');
    await confirmRemovalOf('Max');
    await waitFor(() => {
      expect(screen.queryByRole('status')).toBeNull();
    });
  });
});
