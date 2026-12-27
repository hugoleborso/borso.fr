// @vitest-environment jsdom
import type { Action } from '@domain/action.types';
import { makeCitiesMain, withCitiesSeat } from '@domain/cities/cities-fixture.test-utils';
import type { PendingDecision } from '@domain/game-state.types';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { readChoiceLabelKey } from '@site/lib/board/board-labels.core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import type { GameCache } from '@site/lib/game-cache.core';
import { makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { stubWindowWidth } from '@site/lib/wide-table.test-utils';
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

const PHONE_WIDTH = 375;

beforeEach(() => {
  stubWindowWidth(PHONE_WIDTH);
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

function planRoad(seat: number): void {
  act(() => document.querySelector<HTMLElement>(`button[data-seat="${seat}"]`)?.click());
  press(translate('build.title'));
  press(translate('plan.tile', { build: translate('build.road') }));
}

// @FollowsBlueprint test-component-render
describe('GameScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the placement picked in the bubble with no other confirmation, and shows the refusal the server sends back', async () => {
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
    expect(fetchStub).not.toHaveBeenCalled();
    act(() => document.querySelector<HTMLElement>('[data-testid=board-choice] button')?.click());
    expect(document.querySelector('[data-testid=board-choice]')).toBeNull();
    expect(document.querySelector('[data-testid=confirm-bar]')).toBeNull();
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
    expect(document.querySelectorAll('[data-planned][data-figure^=road]')).toHaveLength(0);
    planRoad(waiting);
    expect(findLabelled(translate('build.title'))).toBeNull();
    activateFirstTarget(translate('board.target.place-road'));
    expect(document.querySelectorAll('[data-planned][data-figure^=road]')).toHaveLength(1);
    expect(document.querySelector('[data-testid=confirm-bar]')).toBeNull();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('opens the menu, the log and the development cards', () => {
    mount(withQueries(<GameScreen cache={makeFixtureCache()} token="seat-token" />));
    press(translate('menu.open'));
    const menu = findLabelled(translate('menu.title'));
    expect(menu?.closest('.sm\\:max-w-lg')?.className).toContain('[--sheet-width:32rem]');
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

  it('keeps the way back on screen for as long as a robot holds the seat, through Escape, the dimmed layer and an open sheet', () => {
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
    mount(withQueries(<GameScreen cache={makeFixtureCache({ view: plain })} token="seat-token" />));
    act(() => {
      findLabelled(translate('menu.title'))?.click();
    });
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1);
    mount(
      withQueries(<GameScreen cache={makeFixtureCache({ view: takenOver })} token="seat-token" />),
    );
    expect(isOffered()).toBe(true);
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1);
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(isOffered()).toBe(true);
    const closeName = i18next.t('sheet.close', { ns: 'common' });
    expect(findLabelled(closeName)).toBeNull();
    mount(withQueries(<GameScreen cache={makeFixtureCache({ view: plain })} token="seat-token" />));
    expect(isOffered()).toBe(false);
  });

  it('keeps what a robot played on screen once the clock gave the seat back, and closes it with no request', () => {
    const fetchStub = vi.fn();
    vi.stubGlobal('fetch', fetchStub);
    const plain = makeFixtureView({ phase: 'main' });
    const controller = {
      kind: 'taken-over',
      reason: 'turn-timer',
      since: '2026-12-21T10:00:00.000Z',
    } as const;
    const takenOver = makeFixtureView({
      phase: 'main',
      seats: plain.seats.map((seat) => (seat.seat === 0 ? { ...seat, controller } : seat)),
    });
    const absence = {
      reason: 'turn-timer',
      turns: 1,
      dice: [2, 6],
      received: {},
      stolen: {},
      built: [],
      points: { before: 2, after: 2 },
    } as const;
    const client = new QueryClient();
    const show = (change: Partial<GameCache>) => {
      mount(
        <QueryClientProvider client={client}>
          <GameScreen cache={makeFixtureCache(change)} token="seat-token" />
        </QueryClientProvider>,
      );
    };
    show({ view: takenOver, absence });
    show({ view: plain });
    expect(isOffered()).toBe(true);
    fetchStub.mockClear();
    act(() => {
      [...document.querySelectorAll<HTMLElement>('[role=dialog] button')]
        .find((button) => button.textContent === translate('resume.button'))
        ?.click();
    });
    expect(isOffered()).toBe(false);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('shows a spectator every seat and no hand', () => {
    const cache = makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) });
    mount(withQueries(<GameScreen cache={cache} token={null} />));
    expect(findLabelled(translate('spectating'))).not.toBeNull();
    expect(document.querySelector('[data-testid=development-stack]')).toBeNull();
    expect(document.body.textContent).toContain('Camille');
  });
});

type DecisionKind = PendingDecision['kind'];
type BoardKind =
  | 'move-blocker'
  | 'choose-pillaged-city'
  | 'relocate-defender'
  | 'remove-defender'
  | 'place-deserted-defender';
type SheetKind = Exclude<DecisionKind, BoardKind>;
type Asked<Kind extends DecisionKind> = readonly [
  Extract<PendingDecision, { readonly kind: Kind }>,
  Extract<Action, { readonly type: Kind }>,
];

const BOARD_DECISIONS: { readonly [Kind in BoardKind]: Asked<Kind> } = {
  'move-blocker': [
    { kind: 'move-blocker', seat: 0, blockers: ['blocker'] },
    { type: 'move-blocker', blocker: 'blocker', tile: 6 },
  ],
  'choose-pillaged-city': [
    { kind: 'choose-pillaged-city', seat: 0, cities: [1] },
    { type: 'choose-pillaged-city', vertex: 1 },
  ],
  'relocate-defender': [
    { kind: 'relocate-defender', seat: 0, from: 2, level: 'basic' },
    { type: 'relocate-defender', to: 1 },
  ],
  'remove-defender': [
    { kind: 'remove-defender', seat: 0, for: 1 },
    { type: 'remove-defender', vertex: 1 },
  ],
  'place-deserted-defender': [
    { kind: 'place-deserted-defender', seat: 0, level: 'basic' },
    { type: 'place-deserted-defender', vertex: 1 },
  ],
};

const SHEET_DECISIONS: { readonly [Kind in SheetKind]: Asked<Kind> } = {
  discard: [
    { kind: 'discard', seat: 0, count: 1, cause: 'seven' },
    { type: 'discard', cards: { wood: 1 } },
  ],
  steal: [
    { kind: 'steal', seat: 0, victims: [1, 2] },
    { type: 'steal', victim: 1 },
  ],
  'choose-gold': [
    { kind: 'choose-gold', seat: 0, count: 1 },
    { type: 'choose-gold', resources: { wood: 1 } },
  ],
  'choose-aqueduct-resource': [
    { kind: 'choose-aqueduct-resource', seat: 0 },
    { type: 'choose-aqueduct-resource', resource: 'wood' },
  ],
  'discard-progress-card': [
    { kind: 'discard-progress-card', seat: 0 },
    { type: 'discard-progress-card', card: 'spy' },
  ],
  'choose-progress-reward': [
    { kind: 'choose-progress-reward', seat: 0 },
    { type: 'choose-progress-reward', track: 'science' },
  ],
  'give-commodity': [
    { kind: 'give-commodity', seat: 0, to: 1 },
    { type: 'give-commodity', commodity: 'paper' },
  ],
  'give-cards': [
    { kind: 'give-cards', seat: 0, to: 1, count: 1 },
    { type: 'give-cards', cards: { wood: 1 } },
  ],
  'take-cards': [
    { kind: 'take-cards', seat: 0, from: 1, count: 1 },
    { type: 'take-cards', cards: { wood: 1 } },
  ],
  'take-progress-card': [
    { kind: 'take-progress-card', seat: 0, from: 1 },
    { type: 'take-progress-card', card: 'spy' },
  ],
};

const SWAP: Action = {
  type: 'play-progress-card',
  card: { kind: 'swap-number-tokens', tiles: [6, 10] },
};
const translateCities = i18next.getFixedT(null, 'cities');

function citiesView(turnSeat: number, change: Partial<SeatView> = {}): SeatView {
  const state = withCitiesSeat(makeCitiesMain(turnSeat), 0, {
    progressCards: { 'swap-number-tokens': 1 },
  });
  return { ...buildSeatView(state, { kind: 'seat', seat: 0 }), legalActions: [], ...change };
}

function asking([decision, answer]: Asked<DecisionKind>, turnSeat: number): SeatView {
  return citiesView(turnSeat, {
    phase: 'awaiting-decisions',
    pending: [decision],
    legalActions: [answer],
  });
}

function show(view: SeatView): void {
  mount(withQueries(<GameScreen cache={makeFixtureCache({ view })} token="seat-token" />));
}

function countTargets(): number {
  return document.querySelectorAll('svg [role=button]').length;
}

function aimTheSwap(): void {
  press(translate('progress.title'));
  press(translateCities('progress.swap-number-tokens'));
  press(translateCities('progress.play'));
}

function pressEscape(): void {
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
}

describe('GameScreen, a decision the seat owes', () => {
  const fetchStub = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchStub.mockReset();
    fetchStub.mockImplementation(async () => await new Promise<Response>(() => undefined));
    vi.stubGlobal('fetch', fetchStub);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function readSent(): unknown {
    const body = fetchStub.mock.calls.at(-1)?.[1]?.body;
    const sent: unknown = typeof body === 'string' ? JSON.parse(body) : null;
    return sent;
  }

  async function sendFromTheBoard(answer: Action): Promise<unknown> {
    activateFirstTarget(translate(readChoiceLabelKey(answer)));
    act(() =>
      document.querySelector<HTMLButtonElement>('[data-testid=board-choice] button')?.click(),
    );
    await settle();
    return readSent();
  }

  it.each(Object.values(BOARD_DECISIONS))(
    'sends the answer pressed on the board during the turn of another seat, for $kind',
    async (...asked) => {
      show(asking(asked, 1));
      expect(await sendFromTheBoard(asked[1])).toMatchObject({ action: asked[1] });
    },
  );

  it.each(Object.values(BOARD_DECISIONS))(
    'sends it as well with a road chosen to plan, for $kind',
    async (...asked) => {
      show(citiesView(1));
      planRoad(0);
      show(asking(asked, 1));
      expect(await sendFromTheBoard(asked[1])).toMatchObject({ action: asked[1] });
    },
  );

  it.each(Object.values(BOARD_DECISIONS))(
    'keeps the board for it over a card aimed and a purchase prepared, in turn or in a rush, for $kind',
    async (...asked) => {
      show(citiesView(0, { legalActions: [SWAP] }));
      aimTheSwap();
      expect(countTargets()).toBe(1);
      show(asking(asked, 0));
      expect(await sendFromTheBoard(asked[1])).toMatchObject({ action: asked[1] });

      const rush = {
        phase: 'rush-live',
        turn: null,
        rush: {
          interval: 1,
          clock: { kind: 'running', nextRollAt: '2099-12-21T00:00:00.000Z' },
          votedDone: [],
          nextBlockerMover: 0,
        },
      } as const;
      const improve: Action = { type: 'improve-city', track: 'trade' };
      show(citiesView(0, { ...rush, legalActions: [improve] }));
      press(translate('build.title'));
      act(() => document.querySelector<HTMLButtonElement>('[data-track=trade]')?.click());
      expect(document.querySelector('[data-testid=confirm-bar]')).not.toBeNull();
      show({ ...asking(asked, 0), ...rush });
      expect(document.querySelector('[data-testid=confirm-bar]')).toBeNull();
      expect(await sendFromTheBoard(asked[1])).toMatchObject({ action: asked[1] });
    },
  );

  it.each(Object.values(SHEET_DECISIONS))(
    'opens a sheet for it during the turn of another seat, for $kind',
    (...asked) => {
      show(asking(asked, 1));
      expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1);
      expect(countTargets()).toBe(0);
    },
  );

  it('keeps the way to give up a chased defender in reach under an own offer', async () => {
    const skip: Action = { type: 'relocate-defender', to: null };
    const offer = {
      id: 4,
      from: 0,
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [1],
      answers: [],
      expiresAt: null,
    };
    const view = asking(BOARD_DECISIONS['relocate-defender'], 1);
    show({ ...view, legalActions: [skip], trades: [offer] });
    press(translate('board.skip'));
    await settle();
    expect(readSent()).toMatchObject({ action: skip });
  });
});

function aiming(change: Partial<SeatView> = {}): SeatView {
  return citiesView(0, { legalActions: [SWAP], ...change });
}

describe('GameScreen, a card aimed at the board', () => {
  it('ends on Escape', () => {
    show(aiming());
    aimTheSwap();
    expect(countTargets()).toBe(1);
    pressEscape();
    expect(countTargets()).toBe(0);
  });

  it('ends on the cancel control beside the log', () => {
    show(aiming());
    aimTheSwap();
    press(translate('cancel'));
    expect(countTargets()).toBe(0);
    expect(findLabelled(translate('cancel'))).toBeNull();
  });

  it('ends once the cards are opened again', () => {
    show(aiming());
    aimTheSwap();
    press(translate('progress.title'));
    press(translate('cancel'));
    expect(countTargets()).toBe(0);
  });

  it('ends with its turn and with its phase, and does not come back with the next one', () => {
    show(aiming());
    aimTheSwap();
    show(aiming({ phase: 'awaiting-decisions' }));
    show(aiming());
    expect(countTargets()).toBe(0);
    aimTheSwap();
    show(aiming({ turn: { seat: 0, number: 5, hasRolled: true, buildWindow: null } }));
    expect(countTargets()).toBe(0);
  });
});

function readNotice(): string | null {
  return document.querySelector('[role=alert]')?.textContent ?? null;
}

function cheer(): void {
  press(translate('reaction.open'));
  press(translate('reaction.cheer'));
}

describe('GameScreen, with no network', () => {
  const failed = i18next.t('failed', { ns: 'lobby' });
  const fetchStub = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchStub.mockReset();
    fetchStub.mockImplementation(
      async () => await Promise.reject(new TypeError('Failed to fetch')),
    );
    vi.stubGlobal('fetch', fetchStub);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function loseTheNextAnswer(): void {
    fetchStub.mockImplementation(async () => await new Promise<Response>(() => undefined));
  }

  it('says above the open decision sheet that the move failed, until it is tried again', async () => {
    show(asking(SHEET_DECISIONS.steal, 1));
    const steal = () =>
      act(() =>
        document.querySelector<HTMLButtonElement>('[role=dialog] button:not([disabled])')?.click(),
      );
    steal();
    await settle();
    expect(fetchStub).toHaveBeenCalledOnce();
    expect(readNotice()).toBe(failed);
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(1);
    loseTheNextAnswer();
    steal();
    await settle();
    expect(fetchStub).toHaveBeenCalledTimes(2);
    expect(readNotice()).toBeNull();
  });

  it('says that the answer to an exchange failed, and keeps the offer', async () => {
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
    show(makeFixtureView({ phase: 'main', trades: [offer], legalActions: [refuse] }));
    press(translate('trade.refuse'));
    await settle();
    expect(readNotice()).toBe(failed);
    expect(document.querySelectorAll('[data-testid=trade-tray]')).toHaveLength(1);
  });

  it('says that a reaction failed, until another one is tried', async () => {
    show(makeFixtureView({ phase: 'main' }));
    cheer();
    await settle();
    expect(readNotice()).toBe(failed);
    loseTheNextAnswer();
    cheer();
    await settle();
    expect(readNotice()).toBeNull();
  });

  it('says that a reaction failed when the server turns it down', async () => {
    fetchStub.mockResolvedValue(new Response('{}', { status: 500 }));
    show(makeFixtureView({ phase: 'main' }));
    cheer();
    await settle();
    expect(readNotice()).toBe(failed);
  });

  it('says inside its sheet that taking the seat back failed, until it is tried again', async () => {
    const plain = makeFixtureView({ phase: 'main' });
    const controller = {
      kind: 'taken-over',
      reason: 'absent',
      since: '2026-12-21T10:00:00.000Z',
    } as const;
    show({
      ...plain,
      seats: plain.seats.map((seat) => (seat.seat === 0 ? { ...seat, controller } : seat)),
    });
    press(translate('resume.button'));
    await settle();
    expect(document.querySelector('[role=dialog] [role=alert]')?.textContent).toBe(failed);
    loseTheNextAnswer();
    press(translate('resume.button'));
    await settle();
    expect(readNotice()).toBeNull();
  });
});
