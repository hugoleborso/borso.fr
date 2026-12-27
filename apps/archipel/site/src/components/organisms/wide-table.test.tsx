// @vitest-environment jsdom
import type { Action } from '@domain/action.types';
import { makeCitiesMain, withCitiesSeat } from '@domain/cities/cities-fixture.test-utils';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import '@site/i18n/i18n.setup';
import type { GameCache } from '@site/lib/game-cache.core';
import { FIXTURE_TABLE, makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { REFUSAL_SHOWN_MILLISECONDS } from '@site/lib/log-order.core';
import { stubWindowWidth, type WindowStub } from '@site/lib/wide-table.test-utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18next from 'i18next';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameScreen } from './GameScreen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const WIDE = 1024;
const PHONE = 1023;
const LONG_NICKNAME = 'Maximilienne Wilhelmine';

const stage: { root: Root | null; container: HTMLDivElement | null; client: QueryClient } = {
  root: null,
  container: null,
  client: new QueryClient(),
};

const translate = i18next.getFixedT(null, 'game');
const translateLog = i18next.getFixedT(null, 'log');
const translateCities = i18next.getFixedT(null, 'cities');

const SWAP: Action = {
  type: 'play-progress-card',
  card: { kind: 'swap-number-tokens', tiles: [6, 10] },
};
const ROAD: Action = { type: 'place-road', edge: 3 };
const OFFER: Action = {
  type: 'offer-trade',
  give: { wood: 1 },
  receive: { ore: 1 },
  recipients: [1],
};

function liftWood(): void {
  act(() => document.querySelector<HTMLElement>('button[data-card=wood]')?.click());
}

function show(change: Partial<GameCache>, token: string | null = 'seat-token'): void {
  act(() => {
    stage.root?.render(
      <QueryClientProvider client={stage.client}>
        <GameScreen cache={makeFixtureCache(change)} token={token} />
      </QueryClientProvider>,
    );
  });
}

function citiesView(change: Partial<SeatView> = {}): SeatView {
  const state = withCitiesSeat(makeCitiesMain(0), 0, {
    progressCards: { 'swap-number-tokens': 1 },
  });
  const view = buildSeatView(state, { kind: 'seat', seat: 0 });
  const ownHand = view.ownHand === null ? null : { ...view.ownHand, hand: { wood: 2 } };
  return { ...view, ownHand, legalActions: [], ...change };
}

function buyingView(): SeatView {
  return makeFixtureView({
    phase: 'main',
    setup: null,
    turn: { seat: 0, number: 4, hasRolled: true, buildWindow: null },
    legalActions: [{ type: 'buy-development-card' }],
  });
}

function listLabelled(label: string, within: ParentNode = document): HTMLElement[] {
  return [...within.querySelectorAll<HTMLElement>('[aria-label]')].filter(
    (element) => element.getAttribute('aria-label') === label,
  );
}

function getLabelled(label: string, within: ParentNode = document): HTMLElement {
  const [found] = listLabelled(label, within);
  if (found === undefined) throw new Error(`nothing labelled "${label}"`);
  return found;
}

function press(label: string, within: ParentNode = document): void {
  act(() => getLabelled(label, within).click());
}

function findOpenLog(): HTMLElement | null {
  return document.querySelector(`section[aria-label="${translateLog('title')}"]:not([role])`);
}

function getOpenLog(): HTMLElement {
  const log = findOpenLog();
  if (log === null) throw new Error('the log is not open');
  return log;
}

function select(selector: string): Element {
  const found = document.querySelector(selector);
  if (found === null) throw new Error(`nothing matches ${selector}`);
  return found;
}

function sortByPosition(parts: readonly Element[]): Element[] {
  return parts.toSorted((left, right) =>
    (left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING) === 0 ? 1 : -1,
  );
}

function activateTarget(label: string): void {
  const target = [...document.querySelectorAll('svg [role=button]')].find(
    (element) => element.getAttribute('aria-label')?.startsWith(label) === true,
  );
  if (target === undefined) throw new Error(`no target "${label}"`);
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}

function pressEscape(): void {
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
}

function listShownSeats(): (string | undefined)[] {
  return [...document.querySelectorAll<HTMLElement>('button[data-seat]')].map(
    (panel) => panel.dataset.seat,
  );
}

function stubRefusal(): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  const { code, status, hostSeat, table, view } = makeFixtureCache();
  const answer = { code, status, hostSeat, table, view, log: [], refused: 'wrong-phase' };
  vi.stubGlobal('fetch', async () => await Promise.resolve(Response.json(answer)));
}

async function sendRefusedSettlement(): Promise<void> {
  activateTarget(translate('board.target.place-settlement'));
  act(() => document.querySelector<HTMLElement>('[data-testid=board-choice] button')?.click());
  await act(async () => {
    await vi.waitFor(() => {
      expect(getOpenLog().textContent).toContain(translateLog('refusal.wrong-phase'));
    });
  });
}

const LONG_NAMED_TABLE = FIXTURE_TABLE.map((entry) =>
  entry.seat === 1 ? { ...entry, nickname: LONG_NICKNAME } : entry,
);

const INCOMING_OFFER = {
  id: 4,
  from: 1,
  give: { wood: 1 },
  receive: { ore: 1 },
  recipients: [0],
  answers: [],
  expiresAt: null,
};

const screenWindow: { stub: WindowStub | null } = { stub: null };

function resizeTo(width: number): void {
  act(() => screenWindow.stub?.resizeTo(width));
}

// @FollowsBlueprint test-component-render
describe('GameScreen on a wide window', () => {
  beforeAll(() => {
    Element.prototype.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 0, y: 0, width: 375, height: 400 });
  });

  beforeEach(() => {
    screenWindow.stub = stubWindowWidth(WIDE);
    const container = document.createElement('div');
    document.body.append(container);
    stage.container = container;
    stage.root = createRoot(container);
    stage.client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } },
    });
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    stage.container?.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('stacks every seat in seat order, each opponent with its whole nickname', () => {
    show({ table: LONG_NAMED_TABLE });
    expect(listShownSeats()).toEqual(['0', '1', '2', '3']);
    expect(select('button[data-seat="1"] [data-seat-name]').textContent).toBe(LONG_NICKNAME);
    expect(select('button[data-seat="1"]').parentElement?.className).toContain('flex-col');
  });

  it('stacks every seat for a spectator, who gets the log and the reactions but no hand', () => {
    show({ view: makeFixtureView({}, { kind: 'spectator' }) }, null);
    expect(listShownSeats()).toEqual(['0', '1', '2', '3']);
    expect(findOpenLog()).not.toBeNull();
    expect(listLabelled(translate('reaction.open'))).toHaveLength(1);
    expect(document.querySelector('[data-testid=development-stack]')).toBeNull();
  });

  it('opens the seat detail between the panels and the log, and closes it by the panel, the layer and Escape', () => {
    show({});
    const panel = document.querySelector<HTMLElement>('button[data-seat="1"]');
    const closings = [
      () => act(() => panel?.click()),
      () => press(i18next.t('sheet.close', { ns: 'common' })),
      pressEscape,
    ];
    for (const close of closings) {
      act(() => panel?.click());
      const inOrder = [
        select('button[data-seat="3"]'),
        select('[data-seat-detail="1"]'),
        getOpenLog(),
      ];
      expect(sortByPosition(inOrder)).toEqual(inOrder);
      close();
      expect(document.querySelector('[data-seat-detail]')).toBeNull();
    }
  });

  it('keeps the log open with its filters and its reactions tab, and no way to close it', () => {
    show({ reactions: [{ id: 1, from: 1, reaction: 'cheer', target: null }] });
    const log = getOpenLog();
    const names = [...log.querySelectorAll('button')].map((button) =>
      button.getAttribute('aria-label'),
    );
    expect(names).toEqual([
      translateLog('filter.all'),
      translateLog('filter.dice'),
      translateLog('filter.trades'),
      translateLog('filter.builds'),
      translateLog('filter.reactions'),
    ]);
    press(translateLog('filter.reactions'), log);
    expect(log.querySelectorAll('li')).toHaveLength(1);
  });

  it.each([
    'filter.all',
    'filter.dice',
    'filter.trades',
    'filter.builds',
    'filter.reactions',
  ] as const)('writes a refused action once, above the list, under the tab %s', async (tab) => {
    stubRefusal();
    show({});
    press(translateLog(tab), getOpenLog());
    await sendRefusedSettlement();
    const list = select('section ol');
    const sentence = translateLog('refusal.wrong-phase');
    expect(getOpenLog().textContent.split(sentence)).toHaveLength(2);
    expect(list.textContent).not.toContain(sentence);
  });

  it('closes the pieces when an action is refused, so its sentence is read in the log they covered', async () => {
    stubRefusal();
    show({ view: { ...buyingView(), legalActions: [{ type: 'end-turn' }] } });
    press(translate('build.title'));
    expect(document.querySelectorAll('[data-build]')).toHaveLength(4);
    const endTurn = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === translate('corner.end-turn'),
    );
    act(() => endTurn?.click());
    await act(async () => {
      await vi.waitFor(() => {
        expect(getOpenLog().textContent).toContain(translateLog('refusal.wrong-phase'));
      });
    });
    expect(document.querySelectorAll('[data-build]')).toHaveLength(0);
  });

  it('moves a refused action into the whole list once the time of the strip is over', async () => {
    stubRefusal();
    show({});
    await sendRefusedSettlement();
    act(() => {
      vi.advanceTimersByTime(REFUSAL_SHOWN_MILLISECONDS);
    });
    const sentence = translateLog('refusal.wrong-phase');
    expect(select('section ol').textContent).toContain(sentence);
    expect(getOpenLog().textContent.split(sentence)).toHaveLength(2);
  });

  it('sets the barbarian track of a cities game between the panels and the log', () => {
    show({ view: citiesView() });
    const inOrder = [
      select('button[data-seat="3"]'),
      select('[data-testid=barbarian-track]'),
      getOpenLog(),
    ];
    expect(sortByPosition(inOrder)).toEqual(inOrder);
  });

  it('opens the pieces over the log from « Construire », beside the hand, and keeps the reactions in the strip above the board', () => {
    show({ view: citiesView() });
    const stack = select('[data-testid=progress-stack]');
    const button = getLabelled(translate('build.title'));
    const reactions = getLabelled(translate('reaction.open'));
    const inOrder = [reactions, stack, button];
    expect(sortByPosition(inOrder)).toEqual(inOrder);
    expect(select('[data-testid=board-top-strip]').contains(reactions)).toBe(true);
    const row = stack.closest(String.raw`.lg\:justify-end`);
    expect(row?.contains(button)).toBe(true);
    expect(document.querySelector('[data-build]')).toBeNull();
    act(() => button.click());
    const panel = select(`[role=dialog][aria-label="${translate('build.title')}"]`);
    expect(panel.contains(getLabelled(translateCities('improvement.label')))).toBe(true);
    expect(panel.querySelectorAll('[data-build]')).toHaveLength(5);
    expect(getOpenLog().parentElement?.contains(panel)).toBe(true);
    act(() => button.click());
    expect(document.querySelector('[data-build]')).toBeNull();
  });

  it('drops the log strip and floats the skip button over the board', () => {
    const skip: Action = { type: 'relocate-defender', to: null };
    show({
      view: citiesView({
        phase: 'awaiting-decisions',
        pending: [{ kind: 'relocate-defender', seat: 0, from: 2, level: 'basic' }],
        legalActions: [skip],
      }),
    });
    expect(listLabelled(translate('logStrip'))).toEqual([]);
    const skipButton = getLabelled(translate('board.skip'));
    expect(select('[data-testid=game-floats]').contains(skipButton)).toBe(true);
  });

  it('cancels a card aimed at the board from the board', () => {
    show({ view: citiesView({ legalActions: [SWAP] }) });
    press(translate('progress.title'));
    press(translateCities('progress.swap-number-tokens'));
    press(translateCities('progress.play'));
    expect(document.querySelectorAll('svg [role=button]')).toHaveLength(1);
    press(translate('cancel'));
    expect(document.querySelectorAll('svg [role=button]')).toHaveLength(0);
    expect(listLabelled(translate('cancel'))).toEqual([]);
  });

  it('leaves one way to cancel once a trade starts over an aimed card', () => {
    show({ view: citiesView({ legalActions: [SWAP, OFFER, { type: 'end-turn' }] }) });
    press(translate('progress.title'));
    press(translateCities('progress.swap-number-tokens'));
    press(translateCities('progress.play'));
    liftWood();
    expect(document.querySelectorAll('[data-testid=trade-tray]')).toHaveLength(1);
    expect(listLabelled(translate('cancel'))).toHaveLength(1);
  });

  it('floats the confirm bar of a purchase over the board, with one way to cancel', () => {
    show({ view: buyingView() });
    press(translate('build.title'));
    press(translate('build.development-card'));
    expect(document.querySelector('[data-build]')).toBeNull();
    expect(select('[data-testid=game-floats]').contains(select('[data-testid=confirm-bar]'))).toBe(
      true,
    );
    expect(listLabelled(translate('cancel'))).toHaveLength(1);
    expect(listLabelled(translate('reaction.open'))).toHaveLength(1);
  });

  it('keeps the reactions button beside a trade tray', () => {
    show({ view: citiesView({ legalActions: [OFFER, { type: 'end-turn' }] }) });
    liftWood();
    expect(document.querySelector('[data-testid=trade-tray]')).not.toBeNull();
    expect(listLabelled(translate('reaction.open'))).toHaveLength(1);
  });

  it('sets a received offer between the board and the hand', () => {
    show({ view: makeFixtureView({ phase: 'main', trades: [INCOMING_OFFER] }) });
    const inOrder = [
      getLabelled(translate('menu.open')),
      select('[data-testid=trade-tray]'),
      select('[data-testid=development-stack]'),
    ];
    expect(sortByPosition(inOrder)).toEqual(inOrder);
  });

  it('floats a rush offer over the board', () => {
    show({
      view: makeFixtureView({
        phase: 'rush-live',
        turn: null,
        rush: {
          interval: 1,
          clock: { kind: 'running', nextRollAt: '2099-12-21T00:00:00.000Z' },
          votedDone: [],
          nextBlockerMover: 0,
        },
        trades: [INCOMING_OFFER],
      }),
    });
    expect(select('[data-testid=game-floats]').contains(select('[data-testid=rush-offer]'))).toBe(
      true,
    );
  });

  it('opens the same log sheet from the menu', () => {
    show({});
    press(translate('menu.open'));
    const menu = select(`[role=dialog][aria-label="${translate('menu.title')}"]`);
    press(translateLog('title'), menu);
    expect(
      document.querySelector(`[role=dialog][aria-label="${translateLog('title')}"]`),
    ).not.toBeNull();
  });

  it('keeps the trade draft when the window crosses 1024 px both ways', () => {
    show({
      view: citiesView({
        legalActions: [OFFER, { type: 'end-turn' }],
      }),
    });
    liftWood();
    expect(document.querySelectorAll('[data-testid=trade-tray]')).toHaveLength(1);
    for (const width of [PHONE, WIDE]) {
      resizeTo(width);
      expect(findOpenLog() === null).toBe(width === PHONE);
      expect(document.querySelectorAll('[data-testid=trade-tray]')).toHaveLength(1);
    }
  });

  it('keeps the chosen build, then the pending action, when the window crosses 1024 px both ways', () => {
    show({ view: citiesView({ legalActions: [ROAD] }) });
    press(translate('build.title'));
    press(translate('build.road'));
    const chosen = translate('build.chosen', { build: translate('build.road') });
    for (const width of [PHONE, WIDE]) {
      resizeTo(width);
      expect(listLabelled(chosen)).toHaveLength(1);
    }
    press(chosen);
    expect(getLabelled(translate('build.road')).getAttribute('aria-pressed')).toBe('true');
    press(translate('build.road'));
    expect(listLabelled(chosen)).toHaveLength(0);
    show({ view: buyingView() });
    press(translate('build.title'));
    press(translate('build.development-card'));
    for (const width of [PHONE, WIDE]) {
      resizeTo(width);
      expect(document.querySelector('[data-testid=confirm-bar]')).not.toBeNull();
    }
  });

  it('keeps the phone below 1024 px, with its log strip, its row of seats and its reactions in the strip above the board', () => {
    resizeTo(PHONE);
    show({ table: LONG_NAMED_TABLE, view: citiesView() });
    expect(findOpenLog()).toBeNull();
    expect(listShownSeats()).toEqual(['0', '1', '2', '3']);
    expect(select('button[data-seat="1"]').parentElement?.className).not.toContain('flex-col');
    const strip = getLabelled(translate('logStrip'));
    const reactions = getLabelled(translate('reaction.open'));
    expect(select('[data-testid=board-top-strip]').contains(reactions)).toBe(true);
    const inOrder = [
      select('button[data-seat="3"]'),
      select('[data-testid=barbarian-track]'),
      getLabelled(translate('menu.open')),
      getLabelled(translate('build.title')),
      strip,
      select('[data-testid=progress-stack]'),
    ];
    expect(sortByPosition(inOrder)).toEqual(inOrder);
  });
});
