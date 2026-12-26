// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { seedBandList } from '../../lib/band/band-start.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import type { SpotifyConnectionView } from '../../lib/queries/spotify.queries';
import { BandSpotifyRow } from './BandSpotifyRow';

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize?state=signed';
const NOT_CONNECTED: SpotifyConnectionView = { status: 'none', accountId: null, accountName: null };
const CONNECTED: SpotifyConnectionView = {
  status: 'connected',
  accountId: 'account-hugo',
  accountName: 'Hugo B.',
};

const leavePageFor = vi.fn<(address: string) => void>();

vi.mock('../../lib/page-location.adapter', () => ({
  leavePageFor: (address: string) => leavePageFor(address),
}));

const installedStubs: FetchStub[] = [];

function renderRow(
  connection: SpotifyConnectionView | Promise<SpotifyConnectionView>,
  authorization: Promise<Response> = Promise.resolve(jsonResponse({ authorizeUrl: AUTHORIZE_URL })),
  kept?: SpotifyConnectionView,
): FetchStub {
  const queryClient = createIsolatedQueryClient();
  if (kept !== undefined) seedBandList(queryClient, 'spotifyConnection', [kept]);
  const stub = stubFetch(async ({ method, url }) => {
    if (method === 'POST') return await authorization;
    const { pathname } = new URL(url);
    const isConnection = pathname === '/api/spotify/connection';
    return jsonResponse(isConnection ? await connection : EMPTY_BAND_ANSWERS[pathname]);
  });
  installedStubs.push(stub);
  render(
    <BandProvider client={queryClient}>
      <BandSpotifyRow className="" />
    </BandProvider>,
  );
  return stub;
}

afterEach(() => {
  cleanup();
  for (const stub of installedStubs.splice(0)) stub.restore();
  leavePageFor.mockClear();
  vi.restoreAllMocks();
});

function setNetwork(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => {
    globalThis.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  });
}

// @FollowsBlueprint test-component-render
describe('the Spotify row of the Band tab', () => {
  it('offers to connect when no account is connected', async () => {
    renderRow(NOT_CONNECTED);
    expect((await screen.findByRole('button')).textContent).toBe('SpotifyConnect');
  });

  it('names the connected account and offers to change it', async () => {
    renderRow(CONNECTED);
    expect((await screen.findByRole('button')).textContent).toBe('SpotifyHugo B.Change');
  });

  it('shows a long account name whole, on as many lines as it takes', async () => {
    const accountName = 'W'.repeat(60);
    renderRow({ ...CONNECTED, accountName });
    const name = await screen.findByText(accountName);
    expect(name.classList.contains('break-words')).toBe(true);
    expect(name.classList.contains('truncate')).toBe(false);
  });

  it('says the connection expired and offers to reconnect', async () => {
    renderRow({ ...CONNECTED, status: 'expired' });
    expect((await screen.findByRole('button')).textContent).toBe('SpotifyExpiredReconnect');
  });

  it('is no button when Spotify cannot be reached from here', async () => {
    renderRow({ ...NOT_CONNECTED, status: 'unavailable' });
    expect(await screen.findByText('Unavailable')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reads the connection again over a kept answer, as on the return from Spotify', async () => {
    const answer = deferred<SpotifyConnectionView>();
    renderRow(answer.promise, undefined, NOT_CONNECTED);
    expect((await screen.findByRole('button')).textContent).toBe('SpotifyConnect');
    answer.resolve(CONNECTED);
    expect(await screen.findByText('Hugo B.')).toBeTruthy();
  });

  it('leaves for the approval page of Spotify on a tap', async () => {
    const stub = renderRow(NOT_CONNECTED);
    fireEvent.click(await screen.findByRole('button'));
    await waitFor(() => expect(leavePageFor).toHaveBeenCalledWith(AUTHORIZE_URL));
    const sent = stub.calls.find((request) => request.method === 'POST');
    expect(sent?.url).toContain('/api/spotify/authorization');
  });

  it('stays on the page and can be tapped again when the start is refused', async () => {
    const refusal = deferred<Response>();
    renderRow(NOT_CONNECTED, refusal.promise);
    const row = await screen.findByRole<HTMLButtonElement>('button');
    fireEvent.click(row);
    await waitFor(() => expect(row.disabled).toBe(true));
    refusal.resolve(jsonResponse({ error: 'spotify-unavailable' }, 409));
    await waitFor(() => expect(row.disabled).toBe(false));
    expect(leavePageFor).not.toHaveBeenCalled();
  });

  it('is greyed with the offline icon without the network, still names the account, then comes back', async () => {
    renderRow(CONNECTED);
    const row = await screen.findByRole<HTMLButtonElement>('button');
    setNetwork(false);
    expect(row.disabled).toBe(true);
    expect(row.textContent).toBe('SpotifyHugo B.Change');
    expect(row.className).toContain('text-ink-faint');
    expect(screen.getByRole('img', { name: i18next.t('common.needsNetwork') })).toBeTruthy();
    setNetwork(true);
    expect(row.disabled).toBe(false);
    expect(row.className).not.toContain('text-ink-faint');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows no offline icon where Spotify cannot be reached with the network either', async () => {
    renderRow({ ...NOT_CONNECTED, status: 'unavailable' });
    await screen.findByText('Unavailable');
    setNetwork(false);
    expect(screen.queryByRole('img')).toBeNull();
  });
});
