// @vitest-environment jsdom
import type { TradeOffer } from '@domain/game-state.types';
import { RESOURCES } from '@domain/board/board.types';
import { HAND_CARDS } from '@domain/rules/hand.core';
import '@site/i18n/i18n.setup';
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
    onCancelAim: null,
    pending: null,
    offer: null,
    own: 0,
    proposer: { name: 'Hugo', body: '#2563eb', ink: '#fff' },
    draft: EMPTY_DRAFT,
    latest: null,
    shakeKey: 0,
    isSending: false,
    canAccept: true,
    seatOf: () => ({ name: 'Hugo', colour: 'blue' }),
    sentenceOf: () => 'line',
    onCycleReceived: vi.fn(),
    onDropGiven: vi.fn(),
    onCancelPending: vi.fn(),
    onConfirmPending: vi.fn(),
    onAcceptOffer: vi.fn(),
    onRefuseOffer: vi.fn(),
    onOpenLog: vi.fn(),
    onOpenReactions: vi.fn(),
    offered: RESOURCES,
    skip: null,
    onSkip: vi.fn(),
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
  it('confirms or cancels a pending placement', () => {
    const props = dockProps({ mode: 'confirm', pending: { type: 'place-road', edge: 3 } });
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

  it('keeps the ten letters of the proposer name on a received offer, with no clipping box', () => {
    expect(mountProposer('Maximilien')?.textContent).toBe('Maximilien');
    expect(mountProposer('Maximilien')?.className).not.toMatch(/truncate|max-w/);
    expect(mountProposer('Maximiliennne')?.textContent).toBe('Maximilien…');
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

  it.each(['accept', 'refuse'] as const)('marks the button of the sent %s', (kind) => {
    const other = kind === 'accept' ? 'refuse' : 'accept';
    const offer = { ...OFFER, answers: [{ seat: 0, answer: { kind } }] };
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer })} />);
    const sent = getButton(translate(`trade.${kind}`));
    const open = getButton(translate(`trade.${other}`));
    expect(sent.getAttribute('aria-pressed')).toBe('true');
    expect(sent.parentElement?.className).toContain('ring-gold');
    expect(open.getAttribute('aria-pressed')).toBe('false');
    expect(open.parentElement?.className).not.toContain('ring-gold');
    expect(document.querySelector('[data-testid=sent-counter]')).toBeNull();
  });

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

  it('writes the own offer on one line once a counter-offer needs the room', () => {
    const answer = { kind: 'counter', give: { ore: 1 }, receive: { wool: 1 } } as const;
    mount(
      <GameDock
        {...dockProps({ mode: 'own-offer', offer: { ...OFFER, answers: [{ seat: 0, answer }] } })}
      />,
    );
    expect(document.querySelector('[data-testid=trade-tray]')).toBeNull();
    expect(
      document.querySelector('[data-testid=own-terms] [role=img]')?.getAttribute('aria-label'),
    ).toBe(
      translate('trade.ownOffer', {
        given: translate('trade.cards', { count: 1, card: translate('resource.wool') }),
        received: translate('trade.cards', { count: 1, card: translate('resource.wood') }),
      }),
    );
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
      mount(<GameDock {...dockProps({ mode, draft, offered: HAND_CARDS })} />);
      expect(listLine('trade.give')).toEqual(['wood', 'paper']);
      expect(listLine('trade.receive')).toEqual([...HAND_CARDS]);
      mount(<GameDock {...dockProps({ mode, draft: EMPTY_DRAFT, offered: RESOURCES })} />);
      expect(listLine('trade.receive')).toEqual([...RESOURCES]);
    },
  );

  it('shows the latest log line, shaking on a refusal, and opens the log and reactions', () => {
    const props = dockProps({
      latest: {
        key: 'refused',
        seat: 1,
        parts: [],
        sentence: 'roll',
        refusal: 'not-your-turn',
        filter: null,
      },
    });
    mount(<GameDock {...props} />);
    expect(getButton(translate('logStrip')).className).toContain('animate-shake');
    press(translate('logStrip'));
    press(translate('reaction.open'));
    expect(props.onOpenLog).toHaveBeenCalledOnce();
    expect(props.onOpenReactions).toHaveBeenCalledOnce();
  });

  it("shows after a roll the roller's gain, then each other seat named with its own", () => {
    const seats = ['Théo', 'Léa'];
    const props = dockProps({
      seatOf: (seat) => ({ name: seats[seat] ?? '', colour: 'blue' }),
      latest: {
        key: 'record-4',
        seat: 0,
        parts: [
          { kind: 'dice', dice: [5, 4] },
          { kind: 'gain', seat: null, cards: [{ card: 'ore', count: 2 }] },
          { kind: 'gain', seat: 1, cards: [{ card: 'wood', count: 1 }] },
        ],
        sentence: 'roll',
        refusal: null,
        filter: 'dice',
      },
    });
    mount(<GameDock {...props} />);
    const gains = [...document.querySelectorAll('[data-testid="log-gain"]')].map(
      (gain) => gain.textContent,
    );
    expect(gains).toEqual(['+2', 'Léa+1']);
  });

  it('keeps every gain of a roll whole, with three gaining seats of long names, by wrapping the line', () => {
    const seats = ['Théo', 'Maximiliennne', 'Bérangère-Anne', 'Clémentine'];
    const props = dockProps({
      seatOf: (seat) => ({ name: seats[seat] ?? '', colour: 'blue' }),
      latest: {
        key: 'record-9',
        seat: 0,
        parts: [
          { kind: 'dice', dice: [3, 3] },
          { kind: 'gain', seat: 1, cards: [{ card: 'wood', count: 2 }] },
          { kind: 'gain', seat: 2, cards: [{ card: 'brick', count: 1 }] },
          {
            kind: 'gain',
            seat: 3,
            cards: [
              { card: 'wheat', count: 1 },
              { card: 'ore', count: 1 },
            ],
          },
        ],
        sentence: 'roll',
        refusal: null,
        filter: 'dice',
      },
    });
    mount(<GameDock {...props} />);
    const gains = [...document.querySelectorAll('[data-testid="log-gain"]')];
    expect(gains.map((gain) => gain.textContent)).toEqual([
      'Maximilien…+2',
      'Bérangère-…+1',
      'Clémentine+1+1',
    ]);
    for (const gain of gains) {
      expect(gain.className).toContain('shrink-0');
      expect(gain.querySelector('.truncate')).toBeNull();
    }
    expect(gains[0]?.parentElement?.parentElement?.className).toContain('flex-wrap');
  });

  it('offers to skip an optional decision from the log strip', () => {
    const skip = { type: 'relocate-defender', to: null } as const;
    const props = dockProps({ skip });
    mount(<GameDock {...props} />);
    press(translate('board.skip'));
    expect(props.onSkip).toHaveBeenCalledWith(skip);
  });
});
