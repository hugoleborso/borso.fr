// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { buildFixtureView } from './board-fixtures.core';
import { projectPanels } from '@site/lib/game-screen.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OpponentStrip } from './OpponentStrip';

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
const PANELS = projectPanels(makeFixtureCache()).filter((panel) => panel.seat !== 0);
const NAMES = ['Camille', 'Hugo', 'Robot', 'Inès'];

function nameOf(seat: number): string {
  return NAMES[seat] ?? '';
}

function labelOf(seat: number): string {
  const panel = PANELS.find((candidate) => candidate.seat === seat);
  return translate('panel.label', {
    name: nameOf(seat),
    points: translate('panel.points', { count: panel?.points }),
    cards: translate('panel.cards', { count: panel?.handCount }),
  });
}

// @FollowsBlueprint test-component-render
describe('OpponentStrip', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it('shows each opponent at rest and toggles the tapped one', () => {
    const onToggle = vi.fn();
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={null}
        onToggle={onToggle}
        isSpectating={false}
      />,
    );
    expect(document.body.textContent).toContain('Hugo');
    expect(document.body.textContent).toContain('Inès');
    press(labelOf(3));
    expect(onToggle).toHaveBeenCalledWith(3);
    expect(document.querySelector('.animate-pop')).toBeNull();
  });

  it('names a single point or card in the singular and more in the plural', () => {
    const [first] = PANELS;
    if (first === undefined) throw new Error('no panel');
    const panels = [
      { ...first, seat: 1, points: 1, handCount: 1 },
      { ...first, seat: 3, points: 2, handCount: 0 },
    ];
    mount(
      <OpponentStrip
        panels={panels}
        nameOf={nameOf}
        openSeat={null}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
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

  it('shows the merchant with the awards of its holder, and the point it gives on the open sheet', () => {
    const view = makeFixtureView();
    const cities = buildFixtureView('cities', 'midgame').cities;
    if (cities === null) throw new RangeError('The cities fixture has cities');
    const holding = { ...view, cities: { ...cities, merchant: { tile: 6, seat: 1 } } };
    mount(
      <OpponentStrip
        panels={projectPanels(makeFixtureCache({ view: holding }))}
        nameOf={nameOf}
        openSeat={1}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
    const holders = [...document.querySelectorAll('[data-seat]')].filter(
      (panel) => panel.querySelector('[data-icon="marker.merchant"]') !== null,
    );
    expect(holders.map((panel) => panel.getAttribute('data-seat'))).toEqual(['1']);
    const cell = document.querySelector(
      `[data-seat-detail="1"] [aria-label="${translate('sheet.merchant', { count: 1 })}"]`,
    );
    expect(cell?.textContent).toBe('1');
  });

  it('shows and says each award of a seat on its panel', () => {
    const [first] = PANELS;
    if (first === undefined) throw new Error('no panel');
    const none = { hasLongestRoad: false, hasLargestArmy: false, merchantPoints: 0 };
    const panels = [
      { ...first, ...none, seat: 1, points: 2, handCount: 2, hasLongestRoad: true },
      { ...first, ...none, seat: 3, points: 2, handCount: 2, hasLargestArmy: true },
    ];
    mount(
      <OpponentStrip
        panels={panels}
        nameOf={nameOf}
        openSeat={null}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
    const shown = [...document.querySelectorAll<HTMLElement>('button[data-seat]')].map((panel) => [
      panel.getAttribute('aria-label'),
      [...panel.querySelectorAll<HTMLElement>('[data-award]')].map((award) => award.dataset.award),
    ]);
    expect(shown).toEqual([
      ['Hugo, 2 points, 2 cartes, route la plus longue', ['award.longest-road']],
      ['Inès, 2 points, 2 cartes, armée la plus puissante', ['award.largest-army']],
    ]);
  });

  it.each([
    ['fr', 'Hugo fait une contre-offre. Tu donnes 2 cartes blé. Tu reçois 1 carte papier.'],
    ['en', 'Hugo makes a counter-offer. You give 2 wheat cards. You receive 1 paper card.'],
  ])(
    'shows and says in %s the counter-offer of a seat on its open sheet',
    async (language, label) => {
      await i18next.changeLanguage(language);
      const [first] = PANELS;
      if (first === undefined) throw new Error('no panel');
      const countering = {
        ...first,
        seat: 1 as const,
        counter: { give: { wheat: 2 }, receive: { paper: 1 } },
      };
      mount(
        <OpponentStrip
          panels={[countering]}
          nameOf={nameOf}
          openSeat={1}
          onToggle={vi.fn()}
          isSpectating={false}
        />,
      );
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
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={1}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
    expect(document.querySelector('[data-icon="marker.merchant"]')).toBeNull();
  });

  it('opens the detail of the open seat under the strip', () => {
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={1}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
    expect(document.querySelector('.animate-pop')?.textContent).toContain('Hugo');
  });

  it('dims the board under an open sheet and closes it by the layer and by Escape, as every sheet does', () => {
    const onToggle = vi.fn();
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={1}
        onToggle={onToggle}
        isSpectating={false}
      />,
    );
    const layer = getButton(i18next.t('common:sheet.close'));
    expect(layer.className).toContain('bg-scrim');
    press(i18next.t('common:sheet.close'));
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onToggle.mock.calls).toStrictEqual([[1], [1]]);
  });

  it('lays no layer while every sheet is closed', () => {
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={null}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
    const labels = [...document.querySelectorAll('button')].map((button) =>
      button.getAttribute('aria-label'),
    );
    expect(labels).not.toContain(i18next.t('common:sheet.close'));
  });

  it('gives every value of the open sheet an accessible name, in French and in English', async () => {
    const [first] = PANELS;
    if (first === undefined) throw new Error('no panel');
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
    const render = () => {
      mount(
        <OpponentStrip
          panels={[panel]}
          nameOf={nameOf}
          openSeat={1}
          onToggle={vi.fn()}
          isSpectating={false}
        />,
      );
      return [...document.querySelectorAll('[data-seat-detail] [role=img]')].map((value) =>
        value.getAttribute('aria-label'),
      );
    };
    expect(render()).toEqual([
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
    expect(render()).toEqual([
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
