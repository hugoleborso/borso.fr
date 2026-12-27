// @vitest-environment jsdom
import type { Action, ActionType } from '@domain/action.types';
import type { GameState } from '@domain/game-state.types';
import { act as play, withHand } from '@domain/rules/game-fixture.test-utils';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import '@site/i18n/i18n.setup';
import {
  type BoardActionType,
  keyOfAddress,
  PLACEMENT_TYPES,
  readReach,
} from '@site/lib/board/board-targets.core';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { stubWindowWidth } from '@site/lib/wide-table.test-utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BoardFixtureName, makeFixtureSettings } from './board-fixtures.core';
import { driveFixtureGame } from './board-fixtures.test-utils';
import { GameScreen } from './GameScreen';

const translate = i18next.getFixedT(null, 'game');
const PHONE = 375;
const WIDE = 1440;
const HAND = { wood: 4, brick: 4, wheat: 4, wool: 4, ore: 4 };
const TERMS = { give: { wood: 1 }, receive: { ore: 1 } };

function startMain(seat: 0 | 1, name: BoardFixtureName = 'base'): GameState {
  const midgame = driveFixtureGame(makeFixtureSettings(name), 'midgame');
  const turn = { seat, number: 40, hasRolled: true, buildWindow: null };
  const state: GameState = { ...midgame, phase: 'main', pending: [], turn };
  return state.seats.reduce((dealt, player) => withHand(dealt, player.seat, HAND), state);
}

function withoutDefenders(state: GameState): GameState {
  return state.cities === null ? state : { ...state, cities: { ...state.cities, defenders: [] } };
}

function listBuilds(view: SeatView): { readonly type: ActionType; readonly spot: string }[] {
  return view.legalActions.flatMap((action) => {
    const reach = readReach(action);
    const isBuild = PLACEMENT_TYPES.has(action.type) && reach.kind === 'spot';
    return isBuild ? [{ type: action.type, spot: keyOfAddress(reach.address) }] : [];
  });
}

function offerFrom(seat: 0 | 1): GameState {
  const recipients = seat === 0 ? ([1, 2, 3] as const) : ([0, 2, 3] as const);
  return play(startMain(seat), seat, { type: 'offer-trade', ...TERMS, recipients });
}

function viewOf(state: GameState): SeatView {
  return buildSeatView(state, { kind: 'seat', seat: 0 });
}

function mountTable(view: SeatView) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: 0 } } });
  const draw = (shown: SeatView) => (
    <QueryClientProvider client={client}>
      <GameScreen cache={makeFixtureCache({ view: shown })} token="seat-token" />
    </QueryClientProvider>
  );
  const { rerender } = render(draw(view));
  return { show: (next: SeatView) => rerender(draw(next)) };
}

const server = { reply: vi.fn<typeof fetch>() };

function listSent(): Action[] {
  return server.reply.mock.calls.map(([, init]) => {
    const body = typeof init?.body === 'string' ? init.body : '{}';
    const { action }: { action: Action } = JSON.parse(body);
    return action;
  });
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((done) => {
      setTimeout(done, 5);
    });
  });
}

function answerWithView(view: SeatView): void {
  const { code, status, hostSeat, table } = makeFixtureCache();
  server.reply.mockImplementation(
    async () =>
      await Promise.resolve(Response.json({ code, status, hostSeat, table, view, log: [] })),
  );
}

function pressCard(card: string): void {
  const [found] = document.querySelectorAll(`[data-testid=hand] [data-card=${card}]`);
  if (found === undefined) throw new Error(`no ${card} in the hand`);
  fireEvent.click(found);
}

function pressSpot(kind: BoardActionType | 'move-pirate'): void {
  const label = translate(`board.target.${kind}`);
  const [spot] = screen.getAllByRole('button', { name: label });
  if (spot === undefined) throw new Error('no spot');
  fireEvent.keyDown(spot, { key: 'Enter' });
}

const listTypes = () => listSent().map((action) => action.type);
const findFrame = () => document.querySelector<HTMLElement>('[data-turn-frame]');
const listMarked = () =>
  [...document.querySelectorAll<HTMLElement>('button[data-seat][aria-current=true]')].map(
    (seat) => seat.dataset.seat,
  );
const statusOf = (seat: number) =>
  document.querySelector<HTMLElement>(`button[data-seat="${seat}"] [data-seat-status] [data-icon]`)
    ?.dataset.icon;
const listNamed = () =>
  [...document.querySelectorAll<HTMLElement>('[data-seat-name]')].map((name) => name.textContent);
const isHandLit = () => screen.getByTestId('hand').dataset.lit;
const listFigures = (within: string) =>
  [...document.querySelectorAll<HTMLElement>(`${within} [data-figure-icon]`)].map(
    (figure) => `${figure.dataset.figureColour ?? ''} ${figure.dataset.figureIcon ?? ''}`,
  );
const openBuild = () =>
  fireEvent.click(screen.getByRole('button', { name: translate('build.title') }));
const findBubble = () => screen.queryByTestId('board-choice');
// @FollowsBlueprint test-component-render
describe('the feel of the table', () => {
  beforeAll(() => {
    Element.prototype.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 0, y: 0, width: 375, height: 400 });
  });

  beforeEach(() => {
    stubWindowWidth(PHONE);
    server.reply = vi.fn<typeof fetch>(async () => await new Promise<Response>(() => undefined));
    vi.stubGlobal('fetch', server.reply);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each([
    { name: 'base', kinds: ['place-road', 'place-settlement', 'place-city'] },
    { name: 'base-sea', kinds: ['place-road', 'place-ship', 'place-city'] },
    { name: 'cities', kinds: ['place-road', 'build-city-wall', 'build-defender'] },
  ] as const)(
    'marks every payable spot of a $name game on the own turn, without dimming the board, and none on another',
    ({ name, kinds }) => {
      const view = viewOf(withoutDefenders(startMain(0, name)));
      const { show } = mountTable(view);
      const builds = listBuilds(view);
      expect(builds.map(({ type }) => type)).toEqual(expect.arrayContaining([...kinds]));
      const spots = new Set(builds.map(({ spot }) => spot));
      expect(document.querySelectorAll('[data-spot-hint]')).toHaveLength(spots.size);
      expect(document.querySelectorAll('[data-veil], [data-sea-veil]')).toHaveLength(0);
      show(viewOf(withoutDefenders(startMain(1, name))));
      expect(document.querySelectorAll('[data-spot-hint]')).toHaveLength(0);
    },
  );

  it.each([
    { kind: 'place-ship', name: 'base-sea' },
    { kind: 'build-city-wall', name: 'cities' },
    { kind: 'build-defender', name: 'cities' },
  ] as const)(
    'sends $kind from the bubble of its mark, at once, when it is all the seat can pay',
    async ({ kind, name }) => {
      const view = viewOf(withoutDefenders(startMain(0, name)));
      const legalActions = view.legalActions.filter((action) => action.type === kind);
      mountTable({ ...view, legalActions });
      pressSpot(kind);
      const bubble = within(screen.getByTestId('board-choice'));
      fireEvent.click(bubble.getByRole('button', { name: translate(`board.target.${kind}`) }));
      await settle();
      expect(listTypes()).toEqual([kind]);
    },
  );

  it('builds from the bubble of the pressed spot, at once', async () => {
    mountTable(viewOf(startMain(0)));
    pressSpot('place-road');
    expect(server.reply).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByTestId('board-choice')).getByRole('button'));
    await settle();
    expect(listSent()).toEqual([expect.objectContaining({ type: 'place-road' })]);
    expect(findBubble()).toBeNull();
    expect(screen.queryByTestId('confirm-bar')).toBeNull();
  });

  it('closes the bubble on Escape and on a press elsewhere', () => {
    mountTable(viewOf(startMain(0)));
    pressSpot('place-road');
    expect(findBubble()).not.toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(findBubble()).toBeNull();
    pressSpot('place-road');
    fireEvent.pointerDown(screen.getByTestId('hand'));
    expect(findBubble()).toBeNull();
    expect(server.reply).not.toHaveBeenCalled();
  });

  it('narrows the marks to the kind of the pressed tile', () => {
    const view = viewOf(startMain(0));
    mountTable(view);
    openBuild();
    fireEvent.click(screen.getByRole('button', { name: translate('build.road') }));
    const roads = view.legalActions.filter((action) => action.type === 'place-road');
    expect(document.querySelectorAll('[data-edge-mark]')).toHaveLength(roads.length);
    expect(document.querySelectorAll('[data-corner-mark], [data-spot-hint]')).toHaveLength(0);
  });

  it('floats every offer, draft and purchase over the board, and keeps the log button under it', () => {
    const { show } = mountTable(viewOf(offerFrom(1)));
    const floats = screen.getByTestId('game-floats');
    expect(floats.contains(screen.getByTestId('trade-tray'))).toBe(true);
    expect(screen.queryByTestId('log-button')).not.toBeNull();
    show(viewOf(startMain(0)));
    pressCard('wood');
    expect(floats.contains(screen.getByTestId('trade-tray'))).toBe(true);
    expect(screen.queryByTestId('log-button')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: translate('cancel') }));
    openBuild();
    fireEvent.click(screen.getByRole('button', { name: translate('build.development-card') }));
    expect(floats.contains(screen.getByTestId('confirm-bar'))).toBe(true);
  });

  it('shows the bank in the right column of a wide table, and in the own sheet of a phone', () => {
    const view = viewOf(startMain(0));
    mountTable(view);
    expect(screen.queryByTestId('bank')).toBeNull();
    fireEvent.click(document.querySelector('button[data-seat="0"]') ?? document.body);
    expect(screen.getByRole('dialog').querySelectorAll('[data-bank]')).toHaveLength(6);
    cleanup();
    stubWindowWidth(WIDE);
    mountTable(view);
    expect(screen.queryAllByTestId('bank')).toHaveLength(1);
    expect(document.querySelector('[data-bank=wood]')?.textContent).toBe(
      String(view.bank.wood ?? 0),
    );
    fireEvent.click(document.querySelector('button[data-seat="0"]') ?? document.body);
    expect(screen.queryAllByTestId('bank')).toHaveLength(1);
  });

  it('writes a price in cards of the colours of the hand', () => {
    mountTable(viewOf(startMain(0)));
    openBuild();
    const road = screen.getByRole('button', { name: translate('build.road') });
    const prices = [...road.querySelectorAll<HTMLElement>('[data-price]')];
    expect(prices.map((card) => card.dataset.price)).toEqual(['wood', 'brick']);
    for (const card of prices) {
      expect(card.className).toContain(`bg-card-${card.dataset.price ?? ''}`);
    }
  });

  it.each([PHONE, WIDE])(
    'takes the end of the turn away while a draft is open, and gives it back once it is closed, at %i px',
    (width) => {
      stubWindowWidth(width);
      mountTable(viewOf(startMain(0)));
      const findEnd = () => screen.queryByRole('button', { name: translate('corner.end-turn') });
      expect(findEnd()).not.toBeNull();
      pressCard('wood');
      expect(findEnd()).toBeNull();
      const tray = within(screen.getByTestId('trade-tray'));
      expect(tray.queryByRole('button', { name: translate('trade.send') })).not.toBeNull();
      expect(
        tray.queryByRole('button', { name: translate('trade.bankAtRate', { rate: 4 }) }),
      ).not.toBeNull();
      fireEvent.click(tray.getByRole('button', { name: translate('cancel') }));
      expect(findEnd()).not.toBeNull();
    },
  );

  it('takes the end of the turn away too when a draft starts under a purchase to confirm', () => {
    mountTable(viewOf(startMain(0)));
    openBuild();
    fireEvent.click(screen.getByRole('button', { name: translate('build.development-card') }));
    pressCard('wood');
    expect(screen.queryByTestId('confirm-bar')).not.toBeNull();
    expect(screen.queryByRole('button', { name: translate('corner.end-turn') })).toBeNull();
  });

  it('gives a card pressed on the line of the draft', () => {
    mountTable(viewOf(startMain(0)));
    pressCard('wood');
    const wool = { card: translate('resource.wool') };
    fireEvent.click(screen.getByRole('button', { name: translate('trade.liftCard', wool) }));
    expect(
      screen.queryByRole('button', { name: translate('trade.giveCard', wool) }),
    ).not.toBeNull();
  });

  it('refuses an offer in one press, which hides it before the server answers and for good', async () => {
    const offered = offerFrom(1);
    const { show } = mountTable(viewOf(offered));
    fireEvent.click(screen.getByRole('button', { name: translate('trade.refuse') }));
    await settle();
    expect(screen.queryByTestId('trade-tray')).toBeNull();
    const refusal = { type: 'answer-trade', offer: 1, answer: { kind: 'refuse' } } as const;
    expect(listSent()).toEqual([expect.objectContaining({ answer: { kind: 'refuse' } })]);
    const [offer] = offered.trades;
    show(viewOf(play(offered, 0, { ...refusal, offer: offer?.id ?? 0 })));
    expect(screen.queryByTestId('trade-tray')).toBeNull();
  });

  it.each([
    {
      name: 'a card of the hand',
      change: () => pressCard('wood'),
      terms: { give: { wood: 2 }, receive: { ore: 1 } },
    },
    {
      name: 'a card of the offer',
      change: () =>
        fireEvent.click(
          screen.getByRole('button', {
            name: translate('trade.receiveCard', { card: translate('resource.ore') }),
          }),
        ),
      terms: { give: { wood: 1 }, receive: { ore: 2 } },
    },
  ])(
    'opens the own offer again as a draft on $name, withdrawn at once',
    async ({ change, terms }) => {
      const offered = offerFrom(0);
      const [offer] = offered.trades;
      const withdraw = { type: 'withdraw-trade', offer: offer?.id ?? 0 } as const;
      const withdrawn = viewOf(play(offered, 0, withdraw));
      answerWithView(withdrawn);
      const { show } = mountTable(viewOf(offered));
      change();
      await settle();
      expect(listSent()).toEqual([withdraw]);
      show(withdrawn);
      fireEvent.click(screen.getByRole('button', { name: translate('trade.send') }));
      await settle();
      expect(listSent()[1]).toMatchObject({ type: 'offer-trade', ...terms });
    },
  );

  it('withdraws again before sending when the first withdrawal was lost, and on cancel', async () => {
    const offered = offerFrom(0);
    server.reply.mockRejectedValue(new Error('offline'));
    mountTable(viewOf(offered));
    pressCard('wood');
    await settle();
    answerWithView(viewOf(offered));
    fireEvent.click(screen.getByRole('button', { name: translate('trade.send') }));
    await settle();
    expect(listTypes()).toEqual(['withdraw-trade', 'withdraw-trade', 'offer-trade']);
    pressCard('wood');
    await settle();
    fireEvent.click(screen.getByRole('button', { name: translate('cancel') }));
    await settle();
    expect(listTypes().slice(3)).toEqual(['withdraw-trade', 'withdraw-trade']);
  });

  it('drops a counter-offer begun on an offer that is gone', () => {
    const { show } = mountTable(viewOf(offerFrom(1)));
    pressCard('wood');
    expect(screen.queryByRole('button', { name: translate('trade.counter') })).not.toBeNull();
    show(viewOf(startMain(1)));
    expect(screen.queryByTestId('trade-tray')).toBeNull();
    show(viewOf(startMain(0)));
    expect(screen.queryByTestId('trade-tray')).toBeNull();
  });

  it('shows nothing of a steal the server settles alone, and sends nothing', () => {
    const state = startMain(0);
    const stealing = (victims: readonly (1 | 2)[]): SeatView =>
      viewOf({
        ...state,
        phase: 'awaiting-decisions',
        pending: [{ kind: 'steal', seat: 0, victims }],
      });
    const { show } = mountTable(stealing([1]));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(server.reply).not.toHaveBeenCalled();
    show(stealing([1, 2]));
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });

  it('opens the seat that plays with its name, lights the own hand on the own turn, and opens nobody in a rush', () => {
    const { show } = mountTable(viewOf(startMain(1)));
    const blue = findFrame()?.style.borderColor;
    expect(isHandLit()).toBe('false');
    expect(listMarked()).toEqual(['1']);
    expect(listNamed()).toHaveLength(1);
    expect(listNamed()).not.toContain(translate('panel.yourTurn'));
    show(viewOf(startMain(0)));
    expect(isHandLit()).toBe('true');
    expect(findFrame()?.style.borderColor).not.toBe(blue);
    expect(listMarked()).toEqual(['0']);
    expect(listNamed()).toEqual([translate('panel.yourTurn')]);
    show({ ...viewOf(startMain(0)), phase: 'rush-live', turn: null, legalActions: [] });
    expect(findFrame()).toBeNull();
    expect(listMarked()).toEqual([]);
    expect(listNamed()).toEqual([]);
  });

  it('frames the board with a hairline at most, and no glow, whoever plays', () => {
    for (const seat of [0, 1] as const) {
      mountTable(viewOf(startMain(seat)));
      const classes = findFrame()?.className.split(' ') ?? [];
      expect(classes).toContain('border-2');
      expect(classes.filter((name) => /shadow|glow|ring|outline/u.test(name))).toEqual([]);
      cleanup();
    }
  });

  it.each([
    { name: 'base', figures: ['road-rising', 'settlement', 'city'] },
    { name: 'base-sea', figures: ['road-rising', 'ship', 'settlement', 'city'] },
    {
      name: 'cities',
      figures: ['road-rising', 'settlement', 'city', 'walled-city', 'idle-defender'],
    },
  ] as const)(
    'shows the builds of a $name game by their pieces, in the colour of the viewer',
    ({ name, figures }) => {
      mountTable(viewOf(startMain(0, name)));
      openBuild();
      expect(listFigures('[data-build]')).toEqual(figures.map((figure) => `red ${figure}`));
    },
  );

  it('shows the setup by its pieces, on the steps and on the main button', () => {
    const setup = driveFixtureGame(makeFixtureSettings('base'), 'setup');
    const view = viewOf(setup);
    const legalActions = [{ type: 'place-road', edge: view.board.edges[0]?.id ?? 0 }] as const;
    mountTable({ ...view, legalActions });
    const steps = ['settlement', 'road-rising', 'settlement', 'road-rising'];
    const group = `[aria-label="${translate('setup.label')}"]`;
    expect(listFigures(group)).toEqual(steps.map((figure) => `red ${figure}`));
    expect(listFigures('[data-testid=main-action]')).toEqual(['red road-rising']);
  });

  it('shows the pieces of the bubble in the colour of the viewer, and those of a seat in its own', () => {
    mountTable(viewOf(startMain(0)));
    pressSpot('place-road');
    expect(listFigures('[data-testid=board-choice]')).toEqual(['red road-rising']);
    fireEvent.click(document.querySelector('button[data-seat="1"]') ?? document.body);
    expect(listFigures('[data-seat-detail]')).toEqual([
      'blue road-rising road-falling',
      'blue settlement',
      'blue city',
      'blue road-rising',
    ]);
  });

  it.each([
    { name: 'base', blocker: 'blocker', spot: 'move-blocker' },
    { name: 'base-sea', blocker: 'pirate', spot: 'move-pirate' },
  ] as const)(
    'moves the $blocker by the one button of its bubble alone',
    async ({ name, blocker, spot }) => {
      const midgame = startMain(1, name);
      const pending = [{ kind: 'move-blocker', seat: 0, blockers: [blocker] }] as const;
      const view = viewOf({ ...midgame, phase: 'awaiting-decisions', pending });
      mountTable(view);
      pressSpot(spot);
      await settle();
      expect(listSent()).toEqual([]);
      expect(listFigures('[data-testid=board-choice]')).toEqual([` ${blocker}`]);
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(findBubble()).toBeNull();
      pressSpot(spot);
      const buttons = within(screen.getByTestId('board-choice')).getAllByRole('button');
      expect(buttons).toHaveLength(1);
      fireEvent.click(buttons[0] ?? document.body);
      await settle();
      expect(listSent()).toEqual([expect.objectContaining({ type: 'move-blocker', blocker })]);
      expect(findBubble()).toBeNull();
    },
  );

  it('shows the longest road in the detail of its holder, by a road in its colour on the gold of an award', () => {
    const state = startMain(0);
    mountTable(viewOf({ ...state, awards: { ...state.awards, longestRoad: 1 } }));
    fireEvent.click(document.querySelector('button[data-seat="1"]') ?? document.body);
    expect(listFigures('[data-seat-detail="1"] .bg-sun')).toEqual(['blue road-rising']);
  });

  it('marks a seat that owes an answer out of its turn apart from the seat that plays', () => {
    mountTable(viewOf(offerFrom(1)));
    expect(listMarked()).toEqual(['1']);
    expect(statusOf(1)).toBeUndefined();
    expect(statusOf(2)).toBe('marker.clock');
    expect(statusOf(0)).toBe('marker.clock');
  });

  it('keeps the cards and the log line of a roll back until the dice rest, never the buttons', () => {
    const before = viewOf(startMain(0));
    const roll = { roller: 0, dice: [4, 4], eventDie: null, revision: 999 } as const;
    const rolled: SeatView = {
      ...before,
      diceHistory: [...before.diceHistory, roll],
      ownHand: before.ownHand === null ? null : { ...before.ownHand, hand: { ...HAND, wood: 6 } },
      seats: before.seats.map((seat) => ({ ...seat, handCount: 9 })),
    };
    const countWood = () =>
      document.querySelector('[data-testid=hand] [data-card=wood]')?.textContent;
    const readPanel = () => document.querySelector('button[data-seat="1"]')?.textContent;
    const { show } = mountTable({ ...before, legalActions: [] });
    const [wood, panel] = [countWood(), readPanel()];
    show(rolled);
    expect([countWood(), readPanel()]).toEqual([wood, panel]);
    expect(document.querySelectorAll('[data-spot-hint]').length).toBeGreaterThan(0);
    const hold = document.querySelector('[data-roll-hold]') ?? document.body;
    fireEvent(hold, new Event('webkitAnimationEnd', { bubbles: true }));
    expect(countWood()).not.toBe(wood);
    expect(readPanel()).not.toBe(panel);
    expect(document.querySelector('[data-roll-hold]')).toBeNull();
  });
});
