import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import { makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { buildFixtureView } from './board-fixtures.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameScreen } from './GameScreen';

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

const translate = i18next.getFixedT(null, 'game');
const translateLog = i18next.getFixedT(null, 'log');

function measureLaidOutBoard(): DOMRect {
  return DOMRect.fromRect({ x: 0, y: 0, width: 375, height: 400 });
}

beforeAll(() => {
  Element.prototype.getBoundingClientRect = measureLaidOutBoard;
});

function activateFirstTarget(label: string): void {
  const target = [...document.querySelectorAll('[role=button]')].find(
    (element) => element.getAttribute('aria-label')?.startsWith(label) === true,
  );
  if (target === undefined) throw new Error(`no target "${label}"`);
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}

function isOffered(): boolean {
  return (
    document.querySelector(`[role=dialog][aria-label="${translate('resume.title')}"]`) !== null
  );
}

// @FollowsBlueprint test-component-render
describe('GameScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('confirms a placement tapped on the board and shows the refusal the server sends back', async () => {
    const cache = makeFixtureCache();
    const { code, status, hostSeat, table, view } = cache;
    const fetchStub = answerWith(200, {
      code,
      status,
      hostSeat,
      table,
      view,
      log: [],
      refused: 'wrong-phase',
    });
    vi.stubGlobal('fetch', fetchStub);
    mount(withQueries(<GameScreen cache={cache} token="seat-token" />));
    expect(findLabelled(translate('setup.label'))).not.toBeNull();
    activateFirstTarget(translate('board.target.place-settlement'));
    expect(document.querySelector('[data-testid=confirm-bar]')).not.toBeNull();
    press(translate('confirm'));
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(
      '/api/games/KX7PQ/actions',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(findLabelled(i18next.t('refusal.wrong-phase', { ns: 'log' }))).not.toBeNull();
  });

  it('plans a road during another turn and draws it as a ghost, sending nothing', () => {
    const fetchStub = vi.fn();
    vi.stubGlobal('fetch', fetchStub);
    const midgame = buildFixtureView('base', 'midgame');
    const waiting = midgame.turn?.seat === 0 ? 1 : 0;
    const view = { ...midgame, viewer: { kind: 'seat' as const, seat: waiting } };
    mount(withQueries(<GameScreen cache={makeFixtureCache({ view })} token="seat-token" />));
    expect(document.querySelectorAll('[data-plans] [data-road]')).toHaveLength(0);
    press(translate('plan.tile', { build: translate('build.road') }));
    activateFirstTarget(translate('board.target.place-road'));
    expect(document.querySelectorAll('[data-plans] [data-road]')).toHaveLength(1);
    expect(document.querySelector('[data-testid=confirm-bar]')).toBeNull();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('opens the menu, the log and the development cards', () => {
    mount(withQueries(<GameScreen cache={makeFixtureCache()} token="seat-token" />));
    press(translate('menu.open'));
    expect(findLabelled(translate('menu.title'))).not.toBeNull();
    press(translate('logStrip'));
    expect(findLabelled(i18next.t('title', { ns: 'log' }))).not.toBeNull();
    press(translate('development.title'));
    expect(document.querySelectorAll('[role=dialog]').length).toBeGreaterThan(0);
  });

  it('draws a received classic offer once, with accept enabled only when it is legal', () => {
    const offer = {
      id: 4,
      from: 1,
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [0],
      answers: [],
      expiresAt: null,
    };
    const refuse = { type: 'answer-trade', offer: 4, answer: { kind: 'refuse' } } as const;
    const view = makeFixtureView({ phase: 'main', trades: [offer], legalActions: [refuse] });
    mount(withQueries(<GameScreen cache={makeFixtureCache({ view })} token="seat-token" />));
    const accepts = [...document.querySelectorAll('button')].filter(
      (button) => button.getAttribute('aria-label') === translate('trade.accept'),
    );
    expect(accepts).toHaveLength(1);
    expect(accepts[0]?.disabled).toBe(true);
    expect(document.querySelectorAll('[data-testid=trade-tray]')).toHaveLength(1);
  });

  it('keeps the way back on screen for as long as a robot holds the seat, through Escape, the dimmed layer and the log', () => {
    const plain = makeFixtureView({ phase: 'main' });
    const takenOver = makeFixtureView({
      phase: 'main',
      seats: plain.seats.map((seat) =>
        seat.seat === 0
          ? {
              ...seat,
              controller: {
                kind: 'taken-over',
                reason: 'absent',
                since: '2026-12-21T10:00:00.000Z',
              },
            }
          : seat,
      ),
    });
    mount(
      withQueries(<GameScreen cache={makeFixtureCache({ view: takenOver })} token="seat-token" />),
    );
    expect(isOffered()).toBe(true);
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(isOffered()).toBe(true);
    const closeName = i18next.t('sheet.close', { ns: 'common' });
    expect(findLabelled(closeName)).toBeNull();
    const logName = translateLog('title');
    act(() => {
      document
        .querySelector<HTMLButtonElement>(
          `[role=dialog][aria-label="${translate('resume.title')}"] button[aria-label="${logName}"]`,
        )
        ?.click();
    });
    expect(isOffered()).toBe(false);
    expect(document.querySelector(`[role=dialog][aria-label="${logName}"]`)).not.toBeNull();
    act(() => {
      findLabelled(closeName)?.click();
    });
    expect(isOffered()).toBe(true);
    mount(withQueries(<GameScreen cache={makeFixtureCache({ view: plain })} token="seat-token" />));
    expect(isOffered()).toBe(false);
  });

  it('shows a spectator every seat and no hand', () => {
    const cache = makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) });
    mount(withQueries(<GameScreen cache={cache} token={null} />));
    expect(findLabelled(translate('spectating'))).not.toBeNull();
    expect(document.querySelector('[data-testid=development-stack]')).toBeNull();
    expect(document.body.textContent).toContain('Camille');
  });
});
