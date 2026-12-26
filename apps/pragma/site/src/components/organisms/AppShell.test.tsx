// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { api } from '../../lib/api.client';
import { requestRealtimeTicket } from '../../lib/queries/realtime.queries';
import { BottomActions } from '../atoms/BottomActions';
import { PageHeader } from '../molecules/PageHeader';
import { AppShell } from './AppShell';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';

const SIGNED_IN = {
  memberId: 'member-1',
  firstName: 'Gui',
  color: '#c0392b',
  username: 'gui',
  phone: null,
  email: null,
  calendarFeeds: [],
};

function answerShellApi(request: Request): Response {
  if (request.url.includes('/api/me')) return jsonResponse(SIGNED_IN);
  return new Response(null, { status: 404 });
}

function stubWideScreen(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function renderAt(address: string): void {
  render(
    <BandProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={[address]}>
        <AppShell />
      </MemoryRouter>
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the application shell', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stubWideScreen();
    stub = stubFetch((request) => Promise.resolve(answerShellApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    vi.unstubAllGlobals();
  });

  it('says it is offline while the live connection gets no answer, and no more once it does', async () => {
    renderAt('/');
    await act(requestRealtimeTicket);
    expect(screen.queryByRole('status')).toBeNull();
    stub?.restore();
    stub = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await act(requestRealtimeTicket);
    expect(screen.getByRole('status').textContent).toContain('Offline');

    stub.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ url: null, ticket: 'signed' })));
    await act(requestRealtimeTicket);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('writes the member’s name above the version, the avatar beside it silent to a screen reader', async () => {
    render(
      <BandProvider client={createIsolatedQueryClient()}>
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
        </MemoryRouter>
      </BandProvider>,
    );
    const name = await screen.findByText('Gui');
    const card = screen.getByRole('link', { name: 'Gui Pragma · v0.1' });
    expect(name.closest('a')).toBe(card);
    expect(card.textContent).toBe('GGuiPragma · v0.1');
  });

  it('sizes a page that fits the screen on the height Safari leaves under its toolbar', async () => {
    const { container } = render(
      <BandProvider client={createIsolatedQueryClient()}>
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
        </MemoryRouter>
      </BandProvider>,
    );
    await whenBandStarted();
    const shell = container.firstElementChild;
    expect(shell?.classList.contains('min-h-(--screen-height)')).toBe(true);
    expect(shell?.classList.contains('has-[[data-fits-screen]]:h-(--screen-height)')).toBe(true);
    expect(shell?.className).not.toContain('dvh');
    const tokens = readFileSync(join(import.meta.dirname, '../../styles/tokens.css'), 'utf8');
    expect(tokens).toContain('--screen-height: calc(100svh - var(--failure-notice-height, 0px));');
  });

  it('leaves the room of the tab bar to the buttons of a page that fits, so its last line can scroll clear of them', async () => {
    const { container } = render(
      <BandProvider client={createIsolatedQueryClient()}>
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
          <BottomActions>
            <button type="button">Save</button>
          </BottomActions>
        </MemoryRouter>
      </BandProvider>,
    );
    await whenBandStarted();
    const main = container.querySelector('main');
    expect(main?.classList.contains('has-[[data-fits-screen]_[data-bottom-room]]:pb-0')).toBe(true);
    expect(main?.classList.contains('[&_:has([data-bottom-room])]:pb-0!')).toBe(true);
    const room = container.querySelector('[data-bottom-room]');
    expect(
      room?.classList.contains('in-data-fits-screen:h-[calc(8rem+env(safe-area-inset-bottom))]'),
    ).toBe(true);
  });

  it('says it is offline on the header of the page, and leaves with the network back', async () => {
    const isOnline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const drawn = DOMRect.fromRect({ width: 375, height: 60 });
    const layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(drawn);
    render(
      <BandProvider client={createIsolatedQueryClient()}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<PageHeader title="Sessions" />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </BandProvider>,
    );
    await whenBandStarted();
    const pill = await screen.findByRole('status', { name: 'Offline' });
    expect(pill.closest('[data-page-header]')).not.toBeNull();
    isOnline.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(screen.queryByRole('status')).toBeNull();
    isOnline.mockRestore();
    layout.mockRestore();
  });

  it('says it is offline while its reads are cut on a phone that says it is online, until one is answered', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const queryClient = createIsolatedQueryClient();
    render(
      <BandProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
        </MemoryRouter>
      </BandProvider>,
    );
    await whenBandStarted();
    expect(screen.queryByRole('status')).toBeNull();
    expect(await screen.findByRole('status', { name: 'Offline' }, { timeout: 5_000 })).toBeTruthy();
    expect(navigator.onLine).toBe(true);
    stub.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'down' }, 500)));
    await act(async () => await queryClient.refetchQueries());
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('says it is offline no more once the server answers one read, while the others wait for their retry', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const queryClient = createIsolatedQueryClient();
    render(
      <BandProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
        </MemoryRouter>
      </BandProvider>,
    );
    expect(await screen.findByRole('status', { name: 'Offline' }, { timeout: 5_000 })).toBeTruthy();
    stub.restore();
    stub = stubFetch((request) => Promise.resolve(answerShellApi(request)));
    await act(async () => await api.api.songs.$get());
    expect(screen.queryByRole('status')).toBeNull();
    const active = queryClient.getQueryCache().findAll({ type: 'active' });
    const waiting = active.filter(({ state }) => state.status === 'error');
    expect(waiting.length).toBeGreaterThan(0);
  });

  it('draws no install offer over the player of a song, and draws it on its other tabs', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1',
      maxTouchPoints: 5,
      onLine: true,
      language: 'en',
    });
    renderAt('/catalog/7?tab=notes');
    await screen.findByText('Gui');
    expect(screen.getByRole('complementary', { name: 'Install pragma' })).toBeTruthy();
    cleanup();
    renderAt('/catalog/7?tab=links');
    await screen.findByText('Gui');
    expect(screen.queryByRole('complementary', { name: 'Install pragma' })).toBeNull();
  });
});
