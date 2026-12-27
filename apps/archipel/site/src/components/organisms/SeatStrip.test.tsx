// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { buildFixtureView } from './board-fixtures.core';
import { type PanelState, projectPanels } from '@site/lib/game-screen.core';
import type { StripSeat } from '@site/lib/seat-strip.core';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SeatStrip } from './SeatStrip';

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

const translate = i18next.getFixedT(null, 'game');
const PANELS = projectPanels(makeFixtureCache());
const NAMES = ['Camille', 'Hugo', 'Robot', 'Inès', 'Zoé', 'Noé'];

function nameOf(seat: number): string {
  return NAMES[seat] ?? '';
}

function getPanel(seat: number): PanelState {
  const panel = PANELS.find((candidate) => candidate.seat === seat);
  if (panel === undefined) throw new Error(`no panel ${seat}`);
  return panel;
}

function seatsOf(panels: readonly PanelState[], open: number | null = null): StripSeat[] {
  return panels.map((panel) => ({
    panel,
    isOwn: panel.seat === 0,
    isOpen: panel.seat === open,
  }));
}

function seatCount(count: 5 | 6): PanelState[] {
  return Array.from({ length: count }, (_, seat) => ({
    ...getPanel(1),
    seat,
  }));
}

function mountStrip(change: Partial<ComponentProps<typeof SeatStrip>> = {}) {
  const props = {
    seats: seatsOf(PANELS),
    nameOf,
    isWide: false,
    isRush: false,
    isCompact: false,
    sharedClock: null,
    onOpenOwnSeat: vi.fn(),
    ...change,
  };
  mount(<SeatStrip {...props} />);
  return props;
}

function getSeat(seat: number): HTMLButtonElement {
  const found = document.querySelector<HTMLButtonElement>(`button[data-seat="${seat}"]`);
  if (found === null) throw new Error(`no seat ${seat}`);
  return found;
}

function tapSeat(seat: number): void {
  act(() => getSeat(seat).click());
}

const listNames = () =>
  [...document.querySelectorAll('[data-seat-name]')].map((name) => name.textContent);
const isStretched = () => getSeat(3).className.split(' ').includes('flex-1');
const isNameUnder = (seat: number) =>
  getSeat(seat)
    .querySelector('[data-seat-name]')
    ?.parentElement?.className.split(' ')
    .includes('order-last');
const listValues = () =>
  [...document.querySelectorAll('[data-seat-detail] [role=img]')].map((value) =>
    value.getAttribute('aria-label'),
  );
const findDetail = () => document.querySelector<HTMLElement>('[data-seat-detail]');

// @FollowsBlueprint test-component-render
describe('SeatStrip', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it('opens the seat that plays with its name, and leaves the others at their points and cards', () => {
    mountStrip({ seats: seatsOf(PANELS, 1) });
    expect(listNames()).toEqual(['Hugo']);
    expect(getSeat(1).className).toContain('ring-sun');
    expect(getSeat(3).className).not.toContain('ring-sun');
    const { points, handCount } = getPanel(3);
    expect(getSeat(3).querySelector('[data-points]')?.textContent).toBe(String(points));
    expect(getSeat(3).querySelector('[data-hand-count]')?.textContent).toBe(String(handCount));
  });

  it('names the own seat by the turn while it plays, and by itself otherwise', () => {
    const own = seatsOf(PANELS, 0);
    mountStrip({ seats: own });
    expect(listNames()).toEqual(['À toi']);
    expect(getSeat(0).getAttribute('aria-label')).toMatch(/^À toi, /);
    mountStrip({ seats: seatsOf(PANELS, 1) });
    expect(getSeat(0).getAttribute('aria-label')).toMatch(/^Moi, /);
  });

  it('opens the own sheet from the own seat, and the detail of an opponent from its seat', () => {
    const { onOpenOwnSeat } = mountStrip();
    tapSeat(0);
    expect(onOpenOwnSeat).toHaveBeenCalledOnce();
    expect(getSeat(0).hasAttribute('aria-expanded')).toBe(false);
    expect(findDetail()).toBeNull();
    tapSeat(1);
    expect(findDetail()?.dataset.seatDetail).toBe('1');
    expect(getSeat(1).getAttribute('aria-expanded')).toBe('true');
    tapSeat(3);
    expect(findDetail()?.dataset.seatDetail).toBe('3');
    expect(getSeat(1).getAttribute('aria-expanded')).toBe('false');
    tapSeat(3);
    expect(findDetail()).toBeNull();
    expect(onOpenOwnSeat).toHaveBeenCalledOnce();
  });

  it('ends the row with the clock everyone shares, or with a pause while it is stopped', () => {
    mountStrip({ isRush: true, sharedClock: { deadline: '2099-01-01T00:00:00.000Z' } });
    const row = getSeat(0).parentElement;
    expect(row?.lastElementChild?.getAttribute('role')).toBe('timer');
    expect(row?.querySelector('[role=timer] .font-clock')).not.toBeNull();
    mountStrip({ isRush: true, sharedClock: { deadline: null } });
    expect(row?.querySelector('[role=timer] .font-clock')).toBeNull();
    expect(row?.querySelector('[role=timer] [data-icon="ui.pause"]')).not.toBeNull();
    mountStrip({ isRush: true });
    expect(document.querySelector('[role=timer]')).toBeNull();
  });

  it('stretches the closed seats over the row only when nothing else fills it', () => {
    mountStrip();
    expect(isStretched()).toBe(true);
    mountStrip({ seats: seatsOf(PANELS, 1) });
    expect(isStretched()).toBe(false);
    mountStrip({ sharedClock: { deadline: null } });
    expect(isStretched()).toBe(false);
  });

  it('puts the name of an open opponent under its counts in a row of six, never in a row of five', () => {
    mountStrip({ seats: seatsOf(seatCount(5), 4) });
    expect(isNameUnder(4)).toBe(false);
    mountStrip({ seats: seatsOf(seatCount(6), 4) });
    expect(isNameUnder(4)).toBe(true);
    mountStrip({ seats: seatsOf(seatCount(6), 0) });
    expect(isNameUnder(0)).toBe(false);
  });

  it('puts a name too long for the counts beside it under them, from four seats', () => {
    const seats = seatsOf(PANELS, 1);
    mountStrip({ seats, nameOf: () => 'Capitaine Barbe-Rousse B' });
    expect(isNameUnder(1)).toBe(true);
    mountStrip({ seats: seats.slice(0, 3), nameOf: () => 'Capitaine Barbe-Rousse B' });
    expect(isNameUnder(1)).toBe(false);
  });

  it('makes room for counts of two digits on a crowded phone', () => {
    const full = seatCount(6).map((panel) => ({ ...panel, points: 12, handCount: 14 }));
    mountStrip({ seats: seatsOf(full) });
    expect(getSeat(3).querySelector('[data-points]')?.className).toContain('text-sm');
    expect(getSeat(3).querySelector('[data-hand-count] svg')?.getAttribute('width')).toBe('8');
    expect(getSeat(3).querySelector('[data-hand-count]')?.className).toContain('gap-px');
    mountStrip({ seats: seatsOf(seatCount(6)) });
    expect(getSeat(3).querySelector('[data-points]')?.className).toContain('text-base');
  });

  it('draws every closed seat as the widest of them, and the open one by its own counts', () => {
    const mixed = seatCount(6).map((panel) =>
      panel.seat === 4 ? { ...panel, points: 11, handCount: 12 } : { ...panel, points: 4 },
    );
    const listCardSizes = () =>
      mixed.map(({ seat }) =>
        getSeat(seat).querySelector('[data-hand-count] svg')?.getAttribute('width'),
      );
    mountStrip({ seats: seatsOf(mixed, 1) });
    expect(listCardSizes()).toEqual(['8', '12', '8', '8', '8', '8']);
    mountStrip({ seats: seatsOf(mixed, 4) });
    expect(listCardSizes()).toEqual(['12', '12', '12', '12', '8', '12']);
  });

  it('stacks every seat with its name on a wide table, tighter when it is compact', () => {
    mountStrip({ isWide: true });
    expect(listNames()).toEqual(['Moi', 'Hugo', 'Robot', 'Inès']);
    const row = getSeat(0).parentElement;
    expect(row?.className).toContain('*:h-13.5');
    mountStrip({ isWide: true, isCompact: true });
    expect(row?.className).toContain('*:h-11.5');
  });

  it('names a single point or card in the singular and more in the plural', () => {
    const first = getPanel(1);
    const panels = [
      { ...first, seat: 1, points: 1, handCount: 1 },
      { ...first, seat: 3, points: 2, handCount: 0 },
    ];
    mountStrip({ seats: seatsOf(panels) });
    const labels = [...document.querySelectorAll('button')].map((button) =>
      button.getAttribute('aria-label'),
    );
    expect(labels).toEqual(['Hugo, 1 point, 1 carte', 'Inès, 2 points, 0 carte']);
    const english = i18next.getFixedT('en', 'game');
    expect(
      english('panel.label', {
        name: 'Hugo',
        points: english('panel.points', { count: 1 }),
        cards: english('panel.cards', { count: 0 }),
      }),
    ).toBe('Hugo, 1 point, 0 cards');
  });

  it('says who holds the merchant, and shows the point it gives on the open sheet', () => {
    const view = makeFixtureView();
    const cities = buildFixtureView('cities', 'midgame').cities;
    if (cities === null) throw new RangeError('The cities fixture has cities');
    const holding = { ...view, cities: { ...cities, merchant: { tile: 6, seat: 1 } } };
    mountStrip({ seats: seatsOf(projectPanels(makeFixtureCache({ view: holding }))) });
    tapSeat(1);
    expect(getSeat(1).getAttribute('aria-label')).toMatch(/, marchand$/);
    expect(getSeat(3).getAttribute('aria-label')).not.toMatch(/marchand/);
    const cell = document.querySelector(
      `[data-seat-detail="1"] [aria-label="${translate('sheet.merchant', { count: 1 })}"]`,
    );
    expect(cell?.textContent).toBe('1');
  });

  it('says each award of a seat with its points and cards', () => {
    const first = getPanel(1);
    const none = { hasLongestRoad: false, hasLargestArmy: false, merchantPoints: 0 };
    const panels = [
      { ...first, ...none, seat: 1, points: 2, handCount: 2, hasLongestRoad: true },
      { ...first, ...none, seat: 3, points: 2, handCount: 2, hasLargestArmy: true },
    ];
    mountStrip({ seats: seatsOf(panels) });
    const labels = [...document.querySelectorAll('button[data-seat]')].map((seat) =>
      seat.getAttribute('aria-label'),
    );
    expect(labels).toEqual([
      'Hugo, 2 points, 2 cartes, route la plus longue',
      'Inès, 2 points, 2 cartes, armée la plus puissante',
    ]);
  });

  it.each([
    ['fr', 'Hugo fait une contre-offre. Tu donnes 2 cartes blé. Tu reçois 1 carte papier.'],
    ['en', 'Hugo makes a counter-offer. You give 2 wheat cards. You receive 1 paper card.'],
  ])(
    'shows and says in %s the counter-offer of a seat on its open sheet',
    async (language, label) => {
      await i18next.changeLanguage(language);
      const first = getPanel(1);
      const countering = {
        ...first,
        seat: 1 as const,
        counter: { give: { wheat: 2 }, receive: { paper: 1 } },
      };
      mountStrip({ seats: seatsOf([countering]) });
      tapSeat(1);
      const line = document.querySelector('[data-seat-detail="1"] [data-testid=terms-line]');
      expect(line?.getAttribute('aria-label')).toBe(label);
      expect(
        [...(line?.querySelectorAll<HTMLElement>('[data-card]') ?? [])].map(
          (card) => card.dataset.card,
        ),
      ).toEqual(['paper', 'wheat']);
      await i18next.changeLanguage('fr');
    },
  );

  it('shows no merchant on the sheet of a seat that does not hold it', () => {
    mountStrip();
    tapSeat(1);
    expect(document.querySelector('[data-icon="marker.merchant"]')).toBeNull();
  });

  it('opens the detail of the open seat under the strip', () => {
    mountStrip();
    tapSeat(1);
    expect(findDetail()?.textContent).toContain('Hugo');
  });

  it('dims the board under an open sheet and closes it by the layer and by Escape, as every sheet does', () => {
    mountStrip();
    tapSeat(1);
    expect(getButton(i18next.t('common:sheet.close')).className).toContain('bg-scrim');
    press(i18next.t('common:sheet.close'));
    expect(findDetail()).toBeNull();
    tapSeat(1);
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(findDetail()).toBeNull();
  });

  it('lays no layer while every sheet is closed', () => {
    mountStrip();
    const labels = [...document.querySelectorAll('button')].map((button) =>
      button.getAttribute('aria-label'),
    );
    expect(labels).not.toContain(i18next.t('common:sheet.close'));
  });

  it('gives every value of the open sheet an accessible name, in French and in English', async () => {
    const first = getPanel(1);
    const panel = {
      ...first,
      seat: 1,
      points: 3,
      handCount: 1,
      developmentCardCount: 2,
      roadLength: 5,
      playedKnights: 1,
      supply: { ...first.supply, settlements: 2, cities: 4, roads: 9 },
      botLevel: 'casual' as const,
      isConnected: false,
    };
    mountStrip({ seats: seatsOf([panel]) });
    tapSeat(1);
    expect(listValues()).toEqual([
      'Amateur',
      'Déconnecté',
      '3 points',
      '1 carte en main',
      '2 cartes de développement',
      'Route la plus longue, 5 tronçons',
      '1 chevalier joué',
      '2 colonies en réserve',
      '4 villes en réserve',
      '9 routes en réserve',
    ]);
    await act(async () => {
      await i18next.changeLanguage('en');
    });
    expect(listValues()).toEqual([
      'Amateur',
      'Disconnected',
      '3 points',
      '1 card in hand',
      '2 development cards',
      'Longest road, 5 segments',
      '1 knight played',
      '2 settlements left',
      '4 cities left',
      '9 roads left',
    ]);
    await act(async () => {
      await i18next.changeLanguage('fr');
    });
  });
});
