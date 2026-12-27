// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import { FIXTURE_TABLE, makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { loadProfile, loadSeatToken, saveSeatToken } from '@site/lib/device-profile.store';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { LobbyScreen } from './LobbyScreen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

function findLabelled(label: string): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>('[aria-label]')].find(
      (element) => element.getAttribute('aria-label') === label,
    ) ?? null
  );
}

function getButton(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].findLast(
    (button) => button.getAttribute('aria-label') === label || button.textContent === label,
  );
  if (found === undefined) throw new Error(`no button "${label}"`);
  return found;
}

function press(label: string): void {
  act(() => {
    getButton(label).click();
  });
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

function withQueries(node: ReactNode): ReactNode {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } },
  });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

async function waitOneTick(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

async function settle(): Promise<void> {
  await waitOneTick();
  await waitOneTick();
  await waitOneTick();
}

function answerWith(status: number, body: unknown) {
  return vi.fn(
    async () =>
      await Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
      ),
  );
}

const translate = i18next.getFixedT(null, 'lobby');

// @FollowsBlueprint test-component-render
describe('LobbyScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lets the host share the code, edit the bots and start a full table', async () => {
    const fetchStub = answerWith(500, { code: 'internal' });
    vi.stubGlobal('fetch', fetchStub);
    mount(
      withQueries(<LobbyScreen cache={makeFixtureCache({ status: 'lobby' })} token="host-token" />),
    );
    expect(findLabelled(translate('code'))?.textContent).toContain('KX7');
    expect(getButton(translate('share.button')).className).toContain(
      RAISED_BUTTON_CLASS_BY_TONE.go,
    );
    expect(getButton(translate('share.button')).className).toContain('h-13');
    expect(getButton(translate('start')).className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    press(translate('share.button'));
    await settle();
    expect(document.querySelector('[role=status]')).not.toBeNull();
    press(translate('bots'));
    expect(document.body.textContent).toContain('Hugo');
    press(translate('save'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/lobby',
      expect.objectContaining({ method: 'PATCH' }),
    );
    press(translate('start'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/start',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(document.body.textContent).toContain(translate('failed'));
  });

  it('paints each seat of the robots sheet the colour the server gives it, never a colour a player already wears', () => {
    const table = FIXTURE_TABLE.slice(0, 2).map((entry) =>
      entry.seat === 1 ? { ...entry, colour: 'white' as const } : entry,
    );
    const cache = makeFixtureCache({ status: 'lobby', table });
    mount(withQueries(<LobbyScreen cache={cache} token="host-token" />));
    press(translate('bots'));
    const rows = [...document.querySelectorAll<HTMLElement>('[role="dialog"] li')];
    expect(rows[0]?.textContent).toContain('Hugo');
    const swatches = rows.map((row) => row.querySelector<HTMLElement>('button > span'));
    expect(swatches.slice(1).map((swatch) => swatch?.style.backgroundColor)).toStrictEqual([
      'var(--color-player-orange)',
      'var(--color-player-blue)',
    ]);
  });

  it('lets a guest say they are ready, which the server keeps', async () => {
    const fetchStub = answerWith(500, { code: 'internal' });
    vi.stubGlobal('fetch', fetchStub);
    const cache = makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE }, 3);
    mount(withQueries(<LobbyScreen cache={cache} token="guest-token" />));
    expect(findLabelled(translate('qr.open'))).toBeNull();
    expect(getButton(translate('ready')).className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    press(translate('ready'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/lobby',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ ready: true }) }),
    );
  });

  it("frees a guest's seat when they leave the lobby, so their home no longer offers it", async () => {
    const fetchStub = vi.fn(async () => await Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchStub);
    saveSeatToken('KX7PQ', 'guest-token');
    const cache = makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE }, 3);
    mount(withQueries(<LobbyScreen cache={cache} token="guest-token" />));
    press(translate('leave'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/seats/me',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(loadSeatToken('KX7PQ')).toBeNull();
    expect(loadProfile().lastGameCode).toBeNull();
    expect(window.location.pathname).toBe('/');
  });

  it('gives the host the same leave control as a guest, which frees their seat and drops the lobby from their home', async () => {
    const fetchStub = vi.fn(async () => await Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchStub);
    saveSeatToken('KX7PQ', 'host-token');
    mount(
      withQueries(<LobbyScreen cache={makeFixtureCache({ status: 'lobby' })} token="host-token" />),
    );
    const leave = getButton(translate('leave'));
    expect(leave.className).toContain('size-13');
    expect(getButton(translate('bots'))).toBeTruthy();
    expect(getButton(translate('start')).className).toContain('min-w-0');
    press(translate('leave'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/seats/me',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(loadSeatToken('KX7PQ')).toBeNull();
    expect(loadProfile().lastGameCode).toBeNull();
    expect(window.location.pathname).toBe('/');
  });

  it('asks the last human to confirm a leave that closes the lobby, and closes it only once confirmed', async () => {
    const fetchStub = vi.fn(async () => await Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchStub);
    saveSeatToken('KX7PQ', 'host-token');
    window.history.replaceState(null, '', '/KX7PQ');
    const table = FIXTURE_TABLE.filter((seat) => seat.seat === 0 || seat.kind === 'bot');
    mount(
      withQueries(
        <LobbyScreen cache={makeFixtureCache({ status: 'lobby', table })} token="host-token" />,
      ),
    );
    press(translate('leave'));
    await settle();
    expect(fetchStub).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(translate('leaveConfirm.question'));
    press(translate('leaveConfirm.stay'));
    expect(document.body.textContent).not.toContain(translate('leaveConfirm.question'));
    press(translate('leave'));
    press(translate('leaveConfirm.close'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/seats/me',
      expect.objectContaining({ method: 'DELETE' }),
    );
    expect(window.location.pathname).toBe('/');
  });

  it('takes the closing question away once another human sits down, so a press then leaves at once and the lobby stays open', async () => {
    const fetchStub = vi.fn(async () => await Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchStub);
    saveSeatToken('KX7PQ', 'host-token');
    window.history.replaceState(null, '', '/KX7PQ');
    const alone = FIXTURE_TABLE.filter((seat) => seat.seat === 0 || seat.kind === 'bot');
    const joined = FIXTURE_TABLE.filter((seat) => seat.seat !== 3);
    const client = new QueryClient({ defaultOptions: { mutations: { retry: 0 } } });
    const renderWith = (table: typeof FIXTURE_TABLE) => (
      <QueryClientProvider client={client}>
        <LobbyScreen cache={makeFixtureCache({ status: 'lobby', table })} token="host-token" />
      </QueryClientProvider>
    );
    mount(renderWith(alone));
    press(translate('leave'));
    expect(document.body.textContent).toContain(translate('leaveConfirm.question'));
    mount(renderWith(joined));
    expect(document.body.textContent).not.toContain(translate('leaveConfirm.question'));
    expect(document.body.textContent).not.toContain(translate('leaveConfirm.close'));
    mount(renderWith(alone));
    expect(document.body.textContent).not.toContain(translate('leaveConfirm.question'));
    mount(renderWith(joined));
    press(translate('leave'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/seats/me',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('asks the human left alone by a leaving guest only once they press leave themselves', async () => {
    const fetchStub = vi.fn(async () => await Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchStub);
    const joined = FIXTURE_TABLE.filter((seat) => seat.seat !== 3);
    const alone = joined.filter((seat) => seat.seat !== 1);
    const client = new QueryClient({ defaultOptions: { mutations: { retry: 0 } } });
    const renderWith = (table: typeof FIXTURE_TABLE) => (
      <QueryClientProvider client={client}>
        <LobbyScreen cache={makeFixtureCache({ status: 'lobby', table })} token="host-token" />
      </QueryClientProvider>
    );
    mount(renderWith(joined));
    mount(renderWith(alone));
    expect(document.body.textContent).not.toContain(translate('leaveConfirm.question'));
    press(translate('leave'));
    await settle();
    expect(fetchStub).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(translate('leaveConfirm.question'));
  });

  it('keeps the guest in the lobby and says so when leaving fails', async () => {
    vi.stubGlobal('fetch', answerWith(409, { error: 'not-in-lobby' }));
    saveSeatToken('KX7PQ', 'guest-token');
    window.history.replaceState(null, '', '/KX7PQ');
    const cache = makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE }, 3);
    mount(withQueries(<LobbyScreen cache={cache} token="guest-token" />));
    press(translate('leave'));
    await settle();
    expect(loadSeatToken('KX7PQ')).toBe('guest-token');
    expect(document.body.textContent).toContain(translate('failed'));
    expect(window.location.pathname).toBe('/KX7PQ');
  });

  it('says inside the colour sheet that the colour failed, and on the lobby once the sheet is closed', async () => {
    const fetchStub = vi.fn(async () => await Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchStub);
    mount(
      withQueries(<LobbyScreen cache={makeFixtureCache({ status: 'lobby' })} token="host-token" />),
    );
    press(translate('join.colour'));
    expect(document.querySelector('[role=alert]')).toBeNull();
    act(() =>
      document
        .querySelector<HTMLElement>(
          '[role=dialog] [aria-checked=false]:not([disabled]), [role=dialog] [aria-pressed=false]:not([disabled])',
        )
        ?.click(),
    );
    await settle();
    expect(fetchStub).toHaveBeenCalledOnce();
    expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(document.querySelector('[role=dialog] [role=alert]')?.textContent).toBe(
      translate('failed'),
    );
    press(i18next.t('sheet.close', { ns: 'common' }));
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(document.querySelector('[role=alert]')?.textContent).toBe(translate('failed'));
  });

  it('says inside the robots sheet that the robots failed, until they are saved again', async () => {
    const fetchStub = vi.fn<typeof fetch>(
      async () => await Promise.reject(new TypeError('Failed to fetch')),
    );
    vi.stubGlobal('fetch', fetchStub);
    mount(
      withQueries(<LobbyScreen cache={makeFixtureCache({ status: 'lobby' })} token="host-token" />),
    );
    press(translate('bots'));
    press(translate('save'));
    await settle();
    expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(document.querySelector('[role=dialog] [role=alert]')?.textContent).toBe(
      translate('failed'),
    );
    fetchStub.mockImplementation(async () => await new Promise<Response>(() => undefined));
    press(translate('save'));
    await settle();
    expect(document.querySelector('[role=alert]')).toBeNull();
  });

  it('keeps the failure of one sheet out of the other', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => await Promise.reject(new TypeError('Failed to fetch'))),
    );
    mount(
      withQueries(<LobbyScreen cache={makeFixtureCache({ status: 'lobby' })} token="host-token" />),
    );
    press(translate('bots'));
    press(translate('save'));
    await settle();
    press(i18next.t('sheet.close', { ns: 'common' }));
    press(translate('join.colour'));
    expect(document.querySelector('[role=dialog]')).not.toBeNull();
    expect(document.querySelector('[role=dialog] [role=alert]')).toBeNull();
  });

  it('shows the host a QR code of the invite link', () => {
    mount(
      withQueries(<LobbyScreen cache={makeFixtureCache({ status: 'lobby' })} token="host-token" />),
    );
    press(translate('qr.open'));
    const code = findLabelled(translate('qr.code'));
    expect(code?.tagName.toLowerCase()).toBe('svg');
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('KX7');
  });

  it('shows a guest the open seats, the code to copy and who starts', () => {
    const cache = makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE.slice(0, 2) }, 1);
    mount(withQueries(<LobbyScreen cache={cache} token="guest-token" />));
    expect(document.body.textContent).toContain(translate('waiting'));
    expect(getButton(translate('waitingHost')).getAttribute('aria-pressed')).toBe('true');
    expect(findLabelled(translate('copy'))).toBeNull();
    expect(document.body.textContent).toContain(translate('copy'));
    press(translate('join.colour'));
    expect(document.querySelector('[role=radiogroup]')).not.toBeNull();
  });

  it('shows a spectator of a full table the seats and why they watch, with no ready or start', () => {
    const cache = makeFixtureCache({
      status: 'lobby',
      table: FIXTURE_TABLE,
      view: makeFixtureView({ phase: 'lobby' }, { kind: 'spectator' }),
    });
    mount(withQueries(<LobbyScreen cache={cache} token={null} />));
    expect(document.querySelector('[role="status"]')?.textContent).toBe(translate('spectating'));
    expect(document.querySelectorAll('ul > li')).toHaveLength(FIXTURE_TABLE.length);
    expect(() => getButton(translate('ready'))).toThrow();
    expect(() => getButton(translate('start'))).toThrow();
    expect(findLabelled(translate('join.colour'))).toBeNull();
    expect(findLabelled(translate('leave'))).not.toBeNull();
    const fetchStub = vi.fn();
    vi.stubGlobal('fetch', fetchStub);
    press(translate('leave'));
    expect(fetchStub).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/');
  });
});
