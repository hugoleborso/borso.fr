// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { resetDraft } from '@site/lib/game-draft.store';
import { composeScreenPath } from '@site/lib/navigation.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { CreateSeatsScreen } from './CreateSeatsScreen';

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

const translate = i18next.getFixedT(null, 'lobby');

function countRows(): number {
  return document.querySelectorAll('li').length;
}

// @FollowsBlueprint test-component-render
describe('CreateSeatsScreen', () => {
  beforeEach(() => {
    resetDraft();
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('holds no scrolling area of its own, so a short phone scrolls the page alone', () => {
    mount(withQueries(<CreateSeatsScreen />));
    expect(document.querySelectorAll('[class*=overflow-y-auto]')).toHaveLength(0);
    expect(document.querySelector('[data-page-shell]')?.className.split(' ')).toContain(
      'min-h-full',
    );
  });

  it('adds a seat and shuffles the seat order from the two controls under the seats', () => {
    mount(withQueries(<CreateSeatsScreen />));
    const before = countRows();
    press(translate('seats.add'));
    expect(countRows()).toBe(before + 1);
    expect(getButton(translate('seats.add')).textContent).toBe(translate('seats.seat'));
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    press(translate('seats.shuffle'));
    expect(random).toHaveBeenCalled();
    expect(countRows()).toBe(before + 1);
    random.mockRestore();
  });

  it('paints the host and each seat the colours the lobby will give them', async () => {
    vi.stubGlobal(
      'fetch',
      answerWith(200, {
        player: {
          id: 'p-1',
          nickname: 'Ada',
          colour: 'blue',
          isGuest: false,
          email: 'ada@example.org',
          signInMethods: ['password'],
        },
      }),
    );
    mount(withQueries(<CreateSeatsScreen />));
    await settle();
    const swatches = [...document.querySelectorAll<HTMLElement>('[style]')]
      .map((element) => element.style.backgroundColor)
      .filter((colour) => colour !== '');
    expect(swatches).toStrictEqual([
      'var(--color-player-blue)',
      'var(--color-player-red)',
      'var(--color-player-orange)',
      'var(--color-player-white)',
    ]);
  });

  it('paints a guest host red, and the seats in the order of the colours', () => {
    mount(withQueries(<CreateSeatsScreen />));
    const swatches = [...document.querySelectorAll<HTMLElement>('[style]')]
      .map((element) => element.style.backgroundColor)
      .filter((colour) => colour !== '');
    expect(swatches).toStrictEqual([
      'var(--color-player-red)',
      'var(--color-player-blue)',
      'var(--color-player-orange)',
      'var(--color-player-white)',
    ]);
  });

  it('opens the lobby only once the host has a nickname', async () => {
    const { code, status, hostSeat, table, view } = makeFixtureCache({ status: 'lobby' });
    const fetchStub = answerWith(201, {
      code,
      status,
      hostSeat,
      table,
      view,
      log: [],
      seatToken: 'seat-token',
    });
    vi.stubGlobal('fetch', fetchStub);
    mount(withQueries(<CreateSeatsScreen />));
    press(translate('seats.open'));
    await settle();
    expect(fetchStub).not.toHaveBeenCalledWith('/api/games', expect.anything());
    const nickname = findLabelled(translate('seats.nickname'));
    expect(nickname?.matches(':invalid')).toBe(true);
    expect(getButton(translate('seats.open')).className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    typeInto(translate('seats.nickname'), 'Camille');
    press(translate('seats.open'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(window.location.pathname).toBe(composeScreenPath({ name: 'game', code }));
  });

  it('says so when the game could not be opened', async () => {
    vi.stubGlobal('fetch', answerWith(500, { code: 'internal' }));
    mount(withQueries(<CreateSeatsScreen />));
    typeInto(translate('seats.nickname'), 'Camille');
    press(translate('seats.open'));
    await settle();
    expect(document.body.textContent).toContain(translate('failed'));
  });
});
