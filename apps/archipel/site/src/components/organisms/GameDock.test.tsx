// @vitest-environment jsdom
import type { TradeOffer } from '@domain/game-state.types';
import { type HandCard, type HandCardCounts, RESOURCES } from '@domain/board/board.types';
import { HAND_CARDS } from '@domain/rules/hand.core';
import '@site/i18n/i18n.setup';
import type { HandCardState } from '@site/lib/game-hand.core';
import { EMPTY_DRAFT } from '@site/lib/trade-draft.core';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameDock } from './GameDock';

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
  from: 1,
  give: { wool: 1 },
  receive: { wood: 1 },
  recipients: [0],
  answers: [],
  expiresAt: null,
};

const CITIES_OFFER: TradeOffer = {
  ...OFFER,
  give: { wood: 2, paper: 1 },
  receive: { wheat: 1, cloth: 1, coin: 1 },
};

function handOf(cards: readonly HandCard[], lifted: HandCardCounts = {}): HandCardState[] {
  return cards.map((card) => ({ card, count: 1, lifted: lifted[card] ?? 0, rate: 4 }));
}

function listLine(label: 'trade.give' | 'trade.receive'): (string | undefined)[] {
  return [
    ...document.querySelectorAll<HTMLElement>(`[aria-label="${translate(label)}"] [data-card]`),
  ].map((card) => card.dataset.card);
}

function dockProps(
  change: Partial<ComponentProps<typeof GameDock>>,
): ComponentProps<typeof GameDock> {
  return {
    mode: 'log',
    pending: null,
    offer: null,
    own: 0,
    ownColour: 'red',
    proposer: { name: 'Hugo', body: '#2563eb', ink: '#fff' },
    draft: EMPTY_DRAFT,
    isSending: false,
    canAccept: true,
    nameOf: () => 'Hugo',
    paintOf: () => null,
    onWithdraw: vi.fn(),
    onConfirmWith: vi.fn(),
    onCycleReceived: vi.fn(),
    onDropGiven: vi.fn(),
    onCancelPending: vi.fn(),
    onConfirmPending: vi.fn(),
    onAcceptOffer: vi.fn(),
    onRefuseOffer: vi.fn(),
    hand: handOf(RESOURCES),
    canSend: true,
    bankTrade: null,
    onLiftGiven: vi.fn(),
    onCancelDraft: vi.fn(),
    onSendDraft: vi.fn(),
    onTradeWithBank: vi.fn(),
    ...change,
  };
}

function mountProposer(name: string): Element | null {
  mount(
    <GameDock
      {...dockProps({
        mode: 'incoming-offer',
        offer: OFFER,
        proposer: { name, body: '#2563eb', ink: '#fff' },
      })}
    />,
  );
  return document.querySelector('[data-testid=offer-proposer]');
}

// @FollowsBlueprint test-component-render
describe('GameDock', () => {
  it('confirms or cancels a pending purchase', () => {
    const props = dockProps({ mode: 'confirm', pending: { type: 'buy-development-card' } });
    mount(<GameDock {...props} />);
    expect(document.querySelector('[data-testid=confirm-bar]')).not.toBeNull();
    press(translate('confirm'));
    press(translate('cancel'));
    expect(props.onConfirmPending).toHaveBeenCalledOnce();
    expect(props.onCancelPending).toHaveBeenCalledOnce();
  });

  it('answers an incoming offer with the proposer named', () => {
    const props = dockProps({ mode: 'incoming-offer', offer: OFFER });
    mount(<GameDock {...props} />);
    expect(document.body.textContent).toContain('Hugo');
    press(translate('trade.accept'));
    press(translate('trade.refuse'));
    expect(props.onAcceptOffer).toHaveBeenCalledOnce();
    expect(props.onRefuseOffer).toHaveBeenCalledOnce();
  });

  it('writes the whole name of the proposer on a received offer, over two lines at need', () => {
    const party = mountProposer('Capitaine Barbe-Rousse B');
    expect(party?.textContent).toBe('Capitaine Barbe-Rousse B');
    expect(party?.className.split(' ')).toContain('wrap-anywhere');
    expect(party?.className).not.toMatch(/truncate|line-clamp|nowrap/);
  });

  it('keeps the accept button disabled while the seat cannot pay the offer, and refuse open', () => {
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer: OFFER, canAccept: false })} />);
    expect(getButton(translate('trade.accept')).disabled).toBe(true);
    expect(getButton(translate('trade.refuse')).disabled).toBe(false);
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer: OFFER, isSending: true })} />);
    expect(getButton(translate('trade.refuse')).disabled).toBe(true);
  });

  it.each([
    ['fr', 'Contre-offre envoyée à Hugo. Tu donnes 1 carte bois. Tu reçois 2 cartes laine.'],
    ['en', 'Counter-offer sent to Hugo. You give 1 wood card. You receive 2 wool cards.'],
  ])(
    'shows and says in %s the counter-offer already sent, under the offer',
    async (language, label) => {
      await i18next.changeLanguage(language);
      const answer = { kind: 'counter', give: { wood: 1 }, receive: { wool: 2 } } as const;
      const offer = { ...OFFER, answers: [{ seat: 0, answer }] };
      mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer })} />);
      const sent = document.querySelector('[data-testid=sent-counter] [role=img]');
      expect(sent?.getAttribute('aria-label')).toBe(label);
      expect(
        [...document.querySelectorAll<HTMLElement>('[data-testid=sent-counter] [data-card]')].map(
          (card) => [card.dataset.card, card.textContent],
        ),
      ).toEqual([
        ['wool', '2'],
        ['wood', ''],
      ]);
      await i18next.changeLanguage('fr');
    },
  );

  it('shows a sent offer and the drafts in the trade tray', () => {
    mount(<GameDock {...dockProps({ mode: 'own-offer', offer: OFFER })} />);
    expect(document.querySelector('[data-testid=trade-tray]')).not.toBeNull();
    const counter = dockProps({ mode: 'counter', draft: { give: {}, receive: { ore: 1 } } });
    mount(<GameDock {...counter} />);
    press(translate('trade.receiveCard', { card: translate('resource.wool') }));
    expect(counter.onCycleReceived).toHaveBeenCalledWith('wool');
    const draft = dockProps({ mode: 'draft', draft: { give: { wood: 1 }, receive: {} } });
    mount(<GameDock {...draft} />);
    press(translate('trade.giveCard', { card: translate('resource.wood') }));
    expect(draft.onDropGiven).toHaveBeenCalledWith('wood');
  });

  it('shows the commodities of an own offer on both lines', () => {
    mount(<GameDock {...dockProps({ mode: 'own-offer', offer: CITIES_OFFER })} />);
    expect(listLine('trade.give')).toEqual(['wood', 'paper']);
    expect(listLine('trade.receive')).toEqual(['wheat', 'cloth', 'coin']);
  });

  it('shows the commodities of an offer from another seat on both lines', () => {
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer: CITIES_OFFER })} />);
    expect(listLine('trade.give')).toEqual(['wheat', 'cloth', 'coin']);
    expect(listLine('trade.receive')).toEqual(['wood', 'paper']);
  });

  it.each(['draft', 'counter'] as const)(
    'shows the commodities given in a %s, and offers commodities to receive in a cities game only',
    (mode) => {
      const draft = { give: { wood: 1, paper: 1 }, receive: {} };
      mount(<GameDock {...dockProps({ mode, draft, hand: handOf(HAND_CARDS) })} />);
      expect(listLine('trade.give')).toEqual([...HAND_CARDS]);
      expect(listLine('trade.receive')).toEqual([...HAND_CARDS]);
      mount(<GameDock {...dockProps({ mode, draft: EMPTY_DRAFT, hand: handOf(RESOURCES) })} />);
      expect(listLine('trade.give')).toEqual([...RESOURCES]);
      expect(listLine('trade.receive')).toEqual([...RESOURCES]);
    },
  );

  it('sends, cancels or takes a draft to the bank from its own panel', () => {
    const props = dockProps({
      mode: 'draft',
      hand: handOf(RESOURCES, { wood: 2 }),
      bankTrade: { type: 'trade-with-bank', give: { wood: 2 }, receive: { ore: 1 } },
    });
    mount(<GameDock {...props} />);
    press(translate('trade.send'));
    press(translate('trade.bankAtRate', { rate: 2 }));
    press(translate('cancel'));
    press(translate('trade.liftCard', { card: translate('resource.wool') }));
    expect(props.onSendDraft).toHaveBeenCalledOnce();
    expect(props.onTradeWithBank).toHaveBeenCalledOnce();
    expect(props.onCancelDraft).toHaveBeenCalledOnce();
    expect(props.onLiftGiven).toHaveBeenCalledWith('wool');
  });

  it('keeps the bank off until the draft is a trade it takes, and while an action is under way', () => {
    const draft = { mode: 'draft', hand: handOf(RESOURCES, { wood: 1 }) } as const;
    const label = translate('trade.bankAtRate', { rate: 4 });
    mount(<GameDock {...dockProps(draft)} />);
    expect(getButton(label).disabled).toBe(true);
    const bankTrade = { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } } as const;
    mount(<GameDock {...dockProps({ ...draft, bankTrade, isSending: true })} />);
    expect(getButton(label).disabled).toBe(true);
  });

  it('sends a counter-offer with no bank beside it', () => {
    const props = dockProps({ mode: 'counter' });
    mount(<GameDock {...props} />);
    expect(() => getButton(translate('trade.bank'))).toThrow('no button');
    press(translate('trade.counter'));
    expect(props.onSendDraft).toHaveBeenCalledOnce();
  });

  it('marks the button of a sent acceptance', () => {
    const offer = { ...OFFER, answers: [{ seat: 0, answer: { kind: 'accept' as const } }] };
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer })} />);
    const accept = getButton(translate('trade.accept'));
    expect(accept.getAttribute('aria-pressed')).toBe('true');
    expect(accept.parentElement?.className).toContain('ring-sun');
    expect(document.querySelector('[data-testid=sent-counter]')).toBeNull();
  });

  it('shows nothing at rest', () => {
    mount(<GameDock {...dockProps({ mode: 'log' })} />);
    expect(stage.container?.children).toHaveLength(0);
  });
});
