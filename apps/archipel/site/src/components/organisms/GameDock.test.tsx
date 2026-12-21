import type { TradeOffer } from '@domain/game-state.types';
import { RESOURCES } from '@domain/board/board.types';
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

function dockProps(
  change: Partial<ComponentProps<typeof GameDock>>,
): ComponentProps<typeof GameDock> {
  return {
    mode: 'log',
    pending: null,
    offer: null,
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

  it('keeps the accept button disabled while the seat cannot pay the offer, and refuse open', () => {
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer: OFFER, canAccept: false })} />);
    expect(getButton(translate('trade.accept')).disabled).toBe(true);
    expect(getButton(translate('trade.refuse')).disabled).toBe(false);
    mount(<GameDock {...dockProps({ mode: 'incoming-offer', offer: OFFER, isSending: true })} />);
    expect(getButton(translate('trade.refuse')).disabled).toBe(true);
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

  it('offers to skip an optional decision from the log strip', () => {
    const skip = { type: 'relocate-defender', to: null } as const;
    const props = dockProps({ skip });
    mount(<GameDock {...props} />);
    press(translate('board.skip'));
    expect(props.onSkip).toHaveBeenCalledWith(skip);
  });
});
