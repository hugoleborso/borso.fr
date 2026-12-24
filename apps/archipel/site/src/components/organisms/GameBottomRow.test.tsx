// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameBottomRow } from './GameBottomRow';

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

const translate = i18next.getFixedT(null, 'game');

const ROAD_TILE = {
  choice: 'road',
  concept: 'action.place-road',
  cost: { wood: 1, brick: 1 },
  isAvailable: true,
  left: 13,
} as const;
const CITY_TILE = {
  choice: 'city',
  concept: 'action.place-city',
  cost: { wheat: 2, ore: 3 },
  isAvailable: false,
  left: 4,
} as const;

function rowProps(
  change: Partial<ComponentProps<typeof GameBottomRow>>,
): ComponentProps<typeof GameBottomRow> {
  return {
    mode: 'build',
    answers: [],
    buildTiles: [ROAD_TILE, CITY_TILE],
    chosenBuild: null,
    canPlan: () => false,
    setupStep: 0,
    ownPoints: 2,
    ownCards: 5,
    ownPaint: paintPlayerColour('red'),
    ownPanel: null,
    canSendCounter: false,
    canTradeWithBank: false,
    bankRate: null,
    canSendOffer: true,
    nameOf: () => 'Hugo',
    paintOf: () => null,
    onWithdraw: vi.fn(),
    onConfirmWith: vi.fn(),
    onCancelDraft: vi.fn(),
    onSendCounter: vi.fn(),
    onTradeWithBank: vi.fn(),
    onSendOffer: vi.fn(),
    onChooseBuild: vi.fn(),
    onOpenOwnSeat: vi.fn(),
    ...change,
  };
}

// @FollowsBlueprint test-component-render
describe('GameBottomRow', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it('chooses an affordable build and opens the own seat', () => {
    const props = rowProps({ chosenBuild: 'road' });
    mount(<GameBottomRow {...props} />);
    expect(getButton(translate('build.city')).disabled).toBe(true);
    expect(getButton(translate('build.road')).getAttribute('aria-pressed')).toBe('true');
    press(translate('build.road'));
    expect(props.onChooseBuild).toHaveBeenCalledWith(ROAD_TILE);
    press('Moi, 2 points, 5 cartes');
    expect(props.onOpenOwnSeat).toHaveBeenCalledOnce();
  });

  it('lets a seat plan a road, a settlement or a city during another turn, never a card', () => {
    const CARD_TILE = {
      choice: 'development-card',
      concept: 'action.buy-development-card',
      cost: { wool: 1, wheat: 1, ore: 1 },
      isAvailable: false,
      left: null,
    } as const;
    const props = rowProps({
      canPlan: (choice) => choice !== 'development-card',
      buildTiles: [{ ...ROAD_TILE, isAvailable: false }, CITY_TILE, CARD_TILE],
    });
    mount(<GameBottomRow {...props} />);
    const city = getButton(translate('plan.tile', { build: translate('build.city') }));
    expect(city.disabled).toBe(false);
    expect(city.dataset.planning).toBe('true');
    expect(city.className).toContain('border-dashed');
    expect(getButton(translate('build.development-card')).disabled).toBe(true);
    expect(getButton(translate('build.development-card')).dataset.planning).toBe('false');
    press(translate('plan.tile', { build: translate('build.road') }));
    expect(props.onChooseBuild).toHaveBeenCalledWith({ ...ROAD_TILE, isAvailable: false });
  });

  it.each([
    { chosenBuild: null, edge: 'border-parchment-edge/40' },
    { chosenBuild: 'road', edge: 'border-brass-rim' },
  ] as const)(
    'draws the dashed edge of a planned build in $edge when $chosenBuild is chosen',
    ({ chosenBuild, edge }) => {
      mount(<GameBottomRow {...rowProps({ canPlan: () => true, chosenBuild })} />);
      const road = getButton(translate('plan.tile', { build: translate('build.road') }));
      expect(road.className.split(' ')).toEqual(expect.arrayContaining(['border-dashed', edge]));
      expect(road.className).not.toContain('border-transparent');
    },
  );

  it('rims a build in brass only once it is chosen', () => {
    mount(<GameBottomRow {...rowProps({ canPlan: () => false, chosenBuild: 'road' })} />);
    expect(getButton(translate('build.road')).className).toContain('brass-fill');
    expect(getButton(translate('build.city')).className).not.toContain('brass');
  });

  it('turns off a build and an offer answer on the flat face, with no fading', () => {
    mount(<GameBottomRow {...rowProps({ buildTiles: [CITY_TILE] })} />);
    const city = getButton(translate('build.city'));
    expect(city.disabled).toBe(true);
    expect(city.className).toContain('off-face');
    expect(city.className).not.toContain('opacity');
    const answers = [{ seat: 1, mark: 'waiting', canConfirm: false, counter: null }] as const;
    mount(<GameBottomRow {...rowProps({ mode: 'own-offer', answers })} />);
    const answer = getButton(translate('trade.confirmWith', { name: 'Hugo' }));
    expect(answer.disabled).toBe(true);
    expect(answer.className).toContain('off-face');
    expect(answer.className).not.toContain('opacity');
  });

  it('turns off a build the board has no spot to plan, and leaves the others open', () => {
    const props = rowProps({
      canPlan: (choice) => choice === 'road',
      buildTiles: [{ ...ROAD_TILE, isAvailable: false }, CITY_TILE],
    });
    mount(<GameBottomRow {...props} />);
    const city = getButton(translate('build.city'));
    expect(city.disabled).toBe(true);
    expect(city.dataset.planning).toBe('false');
    expect(getButton(translate('plan.tile', { build: translate('build.road') })).disabled).toBe(
      false,
    );
  });

  it('offers the trade moves a draft allows', () => {
    const props = rowProps({ mode: 'draft' });
    mount(<GameBottomRow {...props} />);
    expect(getButton(translate('trade.bank')).disabled).toBe(true);
    press(translate('trade.send'));
    press(translate('cancel'));
    expect(props.onSendOffer).toHaveBeenCalledOnce();
    expect(props.onCancelDraft).toHaveBeenCalledOnce();
  });

  it('shows on the trade button the rate a draft reached at a port or the bank', () => {
    const props = rowProps({ mode: 'draft', canTradeWithBank: true, bankRate: 2 });
    mount(<GameBottomRow {...props} />);
    expect(document.querySelector('[data-testid=bank-rate]')?.textContent).toBe('2:1');
    press(translate('trade.bankAtRate', { rate: 2 }));
    expect(props.onTradeWithBank).toHaveBeenCalledOnce();
    mount(<GameBottomRow {...rowProps({ mode: 'draft' })} />);
    expect(document.querySelector('[data-testid=bank-rate]')).toBeNull();
  });

  it('sends a counter-offer only once it is complete', () => {
    mount(<GameBottomRow {...rowProps({ mode: 'counter' })} />);
    expect(getButton(translate('trade.counter')).disabled).toBe(true);
  });

  it('withdraws a sent offer or concludes it with a seat that accepted', () => {
    const props = rowProps({
      mode: 'own-offer',
      answers: [{ seat: 1, mark: 'accept', canConfirm: true, counter: null }],
    });
    mount(<GameBottomRow {...props} />);
    press(translate('trade.confirmWith', { name: 'Hugo' }));
    press(translate('trade.withdraw'));
    expect(props.onConfirmWith).toHaveBeenCalledWith(1);
    expect(props.onWithdraw).toHaveBeenCalledOnce();
  });

  it.each([
    [
      'fr',
      'Conclure avec Hugo. Tu donnes 2 cartes laine et 1 carte tissu. Tu reçois 1 carte minerai.',
    ],
    ['en', 'Trade with Hugo. You give 2 wool cards and 1 cloth card. You receive 1 ore card.'],
  ])(
    'reads in %s what a counter-offer gives and takes before concluding it',
    async (language, label) => {
      await i18next.changeLanguage(language);
      const counter = { give: { wool: 2, cloth: 1 }, receive: { ore: 1 } };
      const props = rowProps({
        mode: 'own-offer',
        answers: [{ seat: 1, mark: 'counter', canConfirm: true, counter }],
      });
      mount(<GameBottomRow {...props} />);
      const answer = getButton(label);
      const sides = [...answer.querySelectorAll('[data-testid=mini-cards]')];
      expect(sides.map((side) => side.textContent)).toEqual(['', '2']);
      expect(
        sides.map((side) =>
          [...side.querySelectorAll<HTMLElement>('[data-card]')].map((card) => card.dataset.card),
        ),
      ).toEqual([['ore'], ['wool', 'cloth']]);
      press(label);
      expect(props.onConfirmWith).toHaveBeenCalledWith(1);
      await i18next.changeLanguage('fr');
    },
  );

  it.each([
    [5, 'puts one side above the other', true],
    [4, 'keeps the two sides beside each other', false],
  ])('with %i kinds on one side of a counter-offer, %s', (kinds, _layout, isStacked) => {
    const give = Object.fromEntries(
      ['wood', 'brick', 'wheat', 'wool', 'ore'].slice(0, kinds).map((card) => [card, 2]),
    );
    const counter = { give, receive: { coin: 1 } };
    mount(
      <GameBottomRow
        {...rowProps({
          mode: 'own-offer',
          answers: [{ seat: 1, mark: 'counter', canConfirm: true, counter }],
        })}
      />,
    );
    const stack = document.querySelector('[data-testid=long-counter]');
    expect(stack !== null).toBe(isStacked);
    const sides = [...document.querySelectorAll('[data-testid=mini-cards]')];
    expect(sides.map((side) => side.querySelectorAll('[data-card]').length)).toEqual([1, kinds]);
    const arrows = sides.map((side) => side.previousElementSibling);
    expect(arrows.map((arrow) => arrow?.getAttribute('data-icon'))).toEqual([
      'action.take-cards',
      'action.give-cards',
    ]);
    expect(arrows[0]?.classList).toContain('text-yes');
    expect(arrows[1]?.classList).toContain('text-no');
  });

  it.each([
    ['fr', 'Moi, 2 points, 5 cartes, route la plus longue, armée la plus puissante, marchand'],
    ['en', 'Me, 2 points, 5 cards, longest road, largest army, merchant'],
  ])('shows and says in %s the awards the own seat holds', async (language, label) => {
    await i18next.changeLanguage(language);
    const ownPanel = {
      hasLongestRoad: true,
      hasLargestArmy: true,
      merchantPoints: 1,
    };
    mount(<GameBottomRow {...rowProps({ ownPanel })} />);
    const shown = [...getButton(label).querySelectorAll<HTMLElement>('[data-award]')];
    expect(shown.map((award) => award.dataset.award)).toEqual([
      'award.longest-road',
      'award.largest-army',
      'marker.merchant',
    ]);
    await i18next.changeLanguage('fr');
  });

  it.each([
    [3, 'grid-flow-col'],
    [5, 'grid-cols-3'],
  ] as const)('lays out %i answers so each name keeps its ten letters', (count, className) => {
    const answers = Array.from({ length: count }, (_, index) => ({
      seat: ([1, 2, 3, 4, 5] as const)[index] ?? 1,
      mark: 'waiting' as const,
      canConfirm: false,
      counter: null,
    }));
    mount(
      <GameBottomRow {...rowProps({ mode: 'own-offer', answers, nameOf: () => 'Bartholomew' })} />,
    );
    const buttons = [...document.querySelectorAll('[data-answer]')];
    expect(buttons.map((button) => button.textContent)).toStrictEqual(
      answers.map(() => 'Bartholome…'),
    );
    expect(buttons[0]?.parentElement?.className.split(' ')).toContain(className);
  });

  it('shows the setup steps during the opening placement', () => {
    mount(<GameBottomRow {...rowProps({ mode: 'setup', setupStep: 1 })} />);
    expect(findLabelled(translate('setup.label'))?.children).toHaveLength(4);
  });

  it.each(['draft', 'counter'] as const)(
    'cancels the %s a lifted card opened on Escape, as « Annuler » does',
    (mode) => {
      const onCancelDraft = vi.fn();
      mount(<GameBottomRow {...rowProps({ mode, onCancelDraft })} />);
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(onCancelDraft).toHaveBeenCalledOnce();
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
      expect(onCancelDraft).toHaveBeenCalledOnce();
    },
  );

  it('leaves the offer to a layer that took the Escape first, and cancels nothing outside a draft', () => {
    const onCancelDraft = vi.fn();
    mount(<GameBottomRow {...rowProps({ mode: 'draft', onCancelDraft })} />);
    const taken = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    taken.preventDefault();
    act(() => {
      document.dispatchEvent(taken);
    });
    mount(<GameBottomRow {...rowProps({ mode: 'build', onCancelDraft })} />);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onCancelDraft).not.toHaveBeenCalled();
  });
});
