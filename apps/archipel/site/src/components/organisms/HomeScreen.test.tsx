// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import { saveProfile, saveSeatToken } from '@site/lib/device-profile.store';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { composeScreenPath } from '@site/lib/navigation.core';
import { LOGO_LAND, LOGO_WIDER_SAND } from '@site/lib/sea/logo-land.utils';
import { readSeaScene } from '@site/lib/sea/sea-scene.store';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { HomeScreen } from './HomeScreen';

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

function typeInto(label: string, value: string): void {
  const input = findLabelled(label);
  if (!(input instanceof HTMLInputElement)) throw new TypeError(`no field "${label}"`);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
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

const translate = i18next.getFixedT(null, 'home');

// @FollowsBlueprint test-component-render
describe('HomeScreen', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('joins a game from a typed code', () => {
    mount(withQueries(<HomeScreen />));
    press(translate('join'));
    press(translate('join'));
    expect(window.location.pathname).toBe('/');
    typeInto(translate('code'), 'kx7pq');
    press(translate('join'));
    expect(window.location.pathname).toBe(composeScreenPath({ name: 'game', code: 'KX7PQ' }));
  });

  it('joins on Enter from the code field, as a keyboard submits a form', () => {
    mount(withQueries(<HomeScreen />));
    press(translate('join'));
    typeInto(translate('code'), 'kx7pq');
    const form = findLabelled(translate('code'))?.closest('form');
    if (form === null || form === undefined) throw new Error('the code field sits in no form');
    act(() => {
      form.requestSubmit();
    });
    expect(window.location.pathname).toBe(composeScreenPath({ name: 'game', code: 'KX7PQ' }));
  });

  it('dims the whole screen under the join sheet, bottom bar included, as every other sheet does', () => {
    mount(withQueries(<HomeScreen />));
    press(translate('join'));
    const sheet = document.querySelector('[role="dialog"]');
    const layer = sheet?.parentElement;
    expect(layer?.hasAttribute('data-sheet')).toBe(true);
    expect(layer?.className.split(' ')).toEqual(expect.arrayContaining(['pinned', 'inset-0']));
    expect(layer?.firstElementChild?.className.split(' ')).toEqual(
      expect.arrayContaining(['pinned', 'inset-0', 'bg-scrim']),
    );
  });

  it('starts a quick solo game and says so when it fails', async () => {
    const fetchStub = answerWith(500, { code: 'internal' });
    vi.stubGlobal('fetch', fetchStub);
    mount(withQueries(<HomeScreen />));
    press(translate('solo'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(document.body.textContent).toContain(translate('failed'));
  });

  it('offers to resume the last game this device sat at', async () => {
    const { code, status, hostSeat, table, view } = makeFixtureCache();
    saveProfile({ nickname: 'Camille', lastGameCode: code });
    saveSeatToken(code, 'seat-token');
    vi.stubGlobal('fetch', answerWith(200, { code, status, hostSeat, table, view, log: [] }));
    mount(withQueries(<HomeScreen />));
    await settle();
    expect(getButton(translate('resume.ownTurn')).className).toContain(
      RAISED_BUTTON_CLASS_BY_TONE.go,
    );
    press(translate('resume.ownTurn'));
    expect(window.location.pathname).toBe(composeScreenPath({ name: 'game', code }));
  });

  it('offers the open lobby of the last seat taken, such as one a group just started', async () => {
    const { code, hostSeat, table, view } = makeFixtureCache();
    saveProfile({ nickname: 'Camille', lastGameCode: 'OLDGM' });
    saveSeatToken(code, 'group-seat-token');
    const lobby = { code, status: 'lobby', hostSeat, table, view, log: [] };
    vi.stubGlobal('fetch', answerWith(200, lobby));
    mount(withQueries(<HomeScreen />));
    await settle();
    expect(document.body.textContent).toContain(translate('resume.lobby'));
  });

  it('shows the large logo as the only land of the sea, its foam past the wider beach', () => {
    mount(withQueries(<HomeScreen />));
    const logo = document.querySelector('header img');
    expect(logo?.getAttribute('alt')).toBe('');
    expect(logo?.nextElementSibling?.textContent).toBe(translate('title'));
    expect(readSeaScene().land).toEqual(LOGO_LAND);
    expect(readSeaScene().widerSand).toBe(LOGO_WIDER_SAND);
  });

  it('starts the game creation from the create tile', () => {
    mount(withQueries(<HomeScreen />));
    press(translate('create'));
    expect(window.location.pathname).toBe(composeScreenPath({ name: 'create-rules' }));
  });

  it('draws the account button as a raised 48 px round, filled by its disc', () => {
    mount(withQueries(<HomeScreen />));
    const account = getButton(translate('account'));
    expect(account.className.split(' ')).toEqual(
      expect.arrayContaining(['size-12', 'rounded-full', 'raised-button']),
    );
    const disc = account.firstElementChild;
    expect(disc?.className.split(' ')).toContain('size-full');
    expect(disc?.querySelector('svg')?.getAttribute('width')).toBe('28');
    expect(account.children).toHaveLength(1);
  });
});
