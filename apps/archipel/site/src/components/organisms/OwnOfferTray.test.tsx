// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import type { TradeOffer } from '@domain/game-state.types';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OwnOfferTray } from './OwnOfferTray';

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

const OFFER: TradeOffer = {
  id: 1,
  from: 0,
  give: { wool: 1 },
  receive: { wood: 1 },
  recipients: [1],
  answers: [],
  expiresAt: null,
};

function swapSides({ give, receive }: Pick<TradeOffer, 'give' | 'receive'>) {
  return { give: receive, receive: give };
}

type TrayChange = Partial<ComponentProps<typeof OwnOfferTray>> &
  Partial<Pick<TradeOffer, 'answers' | 'recipients'>>;

function trayProps({
  answers = OFFER.answers,
  recipients = OFFER.recipients,
  ...change
}: TrayChange): ComponentProps<typeof OwnOfferTray> {
  return {
    offer: { ...OFFER, answers, recipients },
    isSending: false,
    nameOf: () => 'Hugo',
    paintOf: () => null,
    onCycleReceived: vi.fn(),
    onDropGiven: vi.fn(),
    onWithdraw: vi.fn(),
    onConfirmWith: vi.fn(),
    ...change,
  };
}

// @FollowsBlueprint test-component-render
describe('OwnOfferTray', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it('withdraws a sent offer or concludes it with a seat that accepted', () => {
    const props = trayProps({ answers: [{ seat: 1, answer: { kind: 'accept' } }] });
    mount(<OwnOfferTray {...props} />);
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
      const props = trayProps({
        answers: [{ seat: 1, answer: { kind: 'counter', ...swapSides(counter) } }],
      });
      mount(<OwnOfferTray {...props} />);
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
      <OwnOfferTray
        {...trayProps({
          answers: [{ seat: 1, answer: { kind: 'counter', ...swapSides(counter) } }],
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
    [3, 'grid-flow-col'],
    [5, 'grid-cols-3'],
  ] as const)('lays out %i answers so each name keeps its ten letters', (count, className) => {
    const recipients = ([1, 2, 3, 4, 5] as const).slice(0, count);
    mount(
      <OwnOfferTray {...trayProps({ recipients, answers: [], nameOf: () => 'Bartholomew' })} />,
    );
    const buttons = [...document.querySelectorAll('[data-answer]')];
    expect(buttons.map((button) => button.textContent)).toStrictEqual(
      recipients.map(() => 'Bartholome…'),
    );
    expect(buttons[0]?.parentElement?.className.split(' ')).toContain(className);
  });

  it('turns off the answer of a seat still thinking on the flat face, with no fading', () => {
    mount(<OwnOfferTray {...trayProps({})} />);
    const answer = getButton(translate('trade.confirmWith', { name: 'Hugo' }));
    expect(answer.disabled).toBe(true);
    expect(answer.className).toContain('off-face');
    expect(answer.className).not.toContain('opacity');
  });

  it('keeps its cards pressable, countered or not, so the terms can change', () => {
    const answer = { kind: 'counter', give: { ore: 1 }, receive: { wool: 1 } } as const;
    const props = trayProps({ answers: [{ seat: 1, answer }] });
    mount(<OwnOfferTray {...props} />);
    press(translate('trade.receiveCard', { card: translate('resource.wood') }));
    press(translate('trade.giveCard', { card: translate('resource.wool') }));
    expect(props.onCycleReceived).toHaveBeenCalledWith('wood');
    expect(props.onDropGiven).toHaveBeenCalledWith('wool');
  });
});
