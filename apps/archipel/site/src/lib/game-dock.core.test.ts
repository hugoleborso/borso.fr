import type { TradeOffer } from '@domain/game-state.types';
import { describe, expect, it } from 'vitest';
import { describeGameDock, type GameDockFacts } from './game-dock.core';

const OFFER: TradeOffer = {
  id: 1,
  from: 1,
  give: { wood: 1 },
  receive: { ore: 1 },
  recipients: [0],
  answers: [{ seat: 0, answer: { kind: 'accept' } }],
  expiresAt: null,
};
const BANK_TRADE = { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } } as const;
const PENDING = { type: 'end-turn' } as const;
const FACTS: GameDockFacts = {
  mode: 'log',
  pending: null,
  offer: null,
  own: 0,
  isSending: false,
  canAccept: true,
  hand: [],
  bankTrade: null,
};
const EMPTY = { kind: 'empty' };

function dockOf(change: Partial<GameDockFacts>) {
  return describeGameDock({ ...FACTS, ...change });
}

// @FollowsBlueprint test-pure-unit
describe('describeGameDock', () => {
  it('stays empty beside the log', () => {
    expect(dockOf({ pending: PENDING, offer: OFFER })).toStrictEqual(EMPTY);
  });

  it('asks to confirm the action that waits', () => {
    const view = { kind: 'confirm', pending: PENDING };
    expect(dockOf({ mode: 'confirm', pending: PENDING })).toStrictEqual(view);
    expect(dockOf({ mode: 'confirm' })).toStrictEqual(EMPTY);
  });

  it('follows the own offer', () => {
    const view = { kind: 'own-offer', offer: OFFER };
    expect(dockOf({ mode: 'own-offer', offer: OFFER })).toStrictEqual(view);
    expect(dockOf({ mode: 'own-offer' })).toStrictEqual(EMPTY);
  });

  it('shows an incoming offer with the answer already sent', () => {
    const incoming = { mode: 'incoming-offer', offer: OFFER } as const;
    expect(dockOf(incoming)).toMatchObject({
      kind: 'incoming-offer',
      offer: OFFER,
      sent: { hasAccepted: true, counter: null },
      isAcceptHeld: false,
    });
    expect(dockOf({ mode: 'incoming-offer' })).toStrictEqual(EMPTY);
  });

  it('holds the accept while an answer leaves, or when the cards are missing', () => {
    const incoming = { mode: 'incoming-offer', offer: OFFER } as const;
    expect(dockOf({ ...incoming, isSending: true })).toMatchObject({ isAcceptHeld: true });
    expect(dockOf({ ...incoming, canAccept: false })).toMatchObject({ isAcceptHeld: true });
  });

  it('drafts an offer or a counter, with the bank once it takes the cards', () => {
    expect(dockOf({ mode: 'draft' })).toStrictEqual({
      kind: 'draft',
      isCounter: false,
      canTradeWithBank: false,
      bankRate: null,
    });
    expect(dockOf({ mode: 'counter', bankTrade: BANK_TRADE })).toStrictEqual({
      kind: 'draft',
      isCounter: true,
      canTradeWithBank: true,
      bankRate: 4,
    });
    expect(dockOf({ mode: 'draft', bankTrade: BANK_TRADE, isSending: true })).toMatchObject({
      canTradeWithBank: false,
      bankRate: 4,
    });
  });
});
