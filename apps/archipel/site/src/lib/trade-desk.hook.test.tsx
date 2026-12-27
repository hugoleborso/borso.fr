// @vitest-environment jsdom
import type { Action } from '@domain/action.types';
import type { TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import type { SentPlay } from './game-hand.core';
import { useTradeDesk } from './trade-desk.hook';
import { EMPTY_DRAFT } from './trade-draft.core';

const IDLE: SentPlay = { isPending: false, variables: undefined };
const BUSY: SentPlay = { isPending: true, variables: undefined };
const TERMS = { give: { wood: 1 }, receive: { ore: 1 } } as const;
const OWN: TradeOffer = {
  id: 7,
  from: 0,
  ...TERMS,
  recipients: [1, 2, 3],
  answers: [],
  expiresAt: null,
};
const INCOMING: TradeOffer = { ...OWN, id: 8, from: 1, recipients: [0] };
const WITHDRAW: Action = { type: 'withdraw-trade', offer: 7 };
const SENT_TERMS: Action = { type: 'offer-trade', ...TERMS, recipients: [1, 2, 3] };

function viewOn(seat: 0 | 1, trades: readonly TradeOffer[] = []): SeatView {
  const { ownHand } = makeFixtureView();
  if (ownHand === null) throw new Error('the fixture has no own hand');
  return makeFixtureView({
    phase: 'main',
    setup: null,
    turn: { seat, number: 3, hasRolled: true, buildWindow: null },
    ownHand: { ...ownHand, hand: { wood: 2, brick: 1 } },
    trades,
  });
}

function openDesk(view: SeatView, play: SentPlay = IDLE) {
  const sent: { action: Action; onDone: (() => void) | undefined }[] = [];
  const send = (action: Action, onDone?: () => void) => {
    sent.push({ action, onDone });
  };
  const { result, rerender } = renderHook((props) => useTradeDesk(props.view, props.play, send), {
    initialProps: { view, play },
  });
  return {
    read: () => result.current,
    show: (next: SeatView, nextPlay: SentPlay = IDLE) => rerender({ view: next, play: nextPlay }),
    use: (change: (desk: typeof result.current) => void) => act(() => change(result.current)),
    listSent: () => sent.map(({ action }) => action),
    finishLast: () => act(() => sent.at(-1)?.onDone?.()),
  };
}

function draftTerms(desk: ReturnType<typeof openDesk>): void {
  desk.use(({ liftCard }) => liftCard('wood'));
  desk.use(({ cycleReceived }) => cycleReceived('ore'));
}

// @FollowsBlueprint test-hook-probe
describe('useTradeDesk', () => {
  afterEach(cleanup);

  it('drafts an offer from the cards of the hand, up to those it holds, and sends it to every other seat', () => {
    const desk = openDesk(viewOn(0));
    expect(desk.read()).toMatchObject({ draft: EMPTY_DRAFT, canSend: false, offer: null });
    draftTerms(desk);
    expect(desk.read()).toMatchObject({ draft: TERMS, canSend: true });
    for (let press = 0; press < 3; press += 1) desk.use(({ liftCard }) => liftCard('wood'));
    expect(desk.read().draft.give).toEqual({ wood: 2 });
    desk.use(({ dropGiven }) => dropGiven('wood'));
    expect(desk.read().draft).toEqual(TERMS);
    expect(desk.listSent()).toEqual([]);
    desk.use(({ sendDraft }) => sendDraft());
    expect(desk.listSent()).toEqual([SENT_TERMS]);
    expect(desk.read().draft).toEqual(TERMS);
    desk.finishLast();
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('sends nothing more while an action is under way', () => {
    const desk = openDesk(viewOn(0));
    draftTerms(desk);
    desk.show(viewOn(0), BUSY);
    expect(desk.read()).toMatchObject({ draft: TERMS, canSend: false });
  });

  it('lifts no card when there is nothing to trade, nor any from a hand it cannot see', () => {
    for (const view of [viewOn(1), { ...viewOn(0), phase: 'awaiting-decisions' as const }]) {
      const desk = openDesk(view);
      desk.use(({ liftCard }) => liftCard('wood'));
      expect(desk.read().draft).toEqual(EMPTY_DRAFT);
    }
    const unseen = openDesk({ ...viewOn(0), ownHand: null });
    unseen.use(({ liftCard }) => liftCard('wood'));
    expect(unseen.read().draft).toEqual(EMPTY_DRAFT);
  });

  it.each([
    {
      name: 'a card of the hand',
      change: 'liftCard',
      card: 'wood',
      terms: { give: { wood: 2 }, receive: { ore: 1 } },
    },
    {
      name: 'a card it gives',
      change: 'dropGiven',
      card: 'wood',
      terms: { give: {}, receive: { ore: 1 } },
    },
    {
      name: 'a card it receives',
      change: 'cycleReceived',
      card: 'ore',
      terms: { give: { wood: 1 }, receive: { ore: 2 } },
    },
  ] as const)(
    'withdraws the open offer at a press on $name, and holds its terms with that change',
    ({ change, card, terms }) => {
      const desk = openDesk(viewOn(0, [OWN]));
      expect(desk.read()).toMatchObject({
        moment: { kind: 'own-offer' },
        offer: OWN,
        draft: EMPTY_DRAFT,
      });
      desk.use((open) => open[change](card));
      expect(desk.listSent()).toEqual([WITHDRAW]);
      expect(desk.read().draft).toEqual(terms);
      expect(desk.read()).toMatchObject({ moment: { kind: 'none' }, offer: null });
      expect(desk.read().table.trades).toEqual([]);
    },
  );

  it('leaves the withdrawal to the sending of the draft while another action is under way', () => {
    const desk = openDesk(viewOn(0, [OWN]), BUSY);
    desk.use(({ liftCard }) => liftCard('brick'));
    expect(desk.listSent()).toEqual([]);
    expect(desk.read().draft).toEqual({ give: { wood: 1, brick: 1 }, receive: { ore: 1 } });
  });

  it('withdraws an offer still open before it sends the draft that replaces it', () => {
    const desk = openDesk(viewOn(0, [OWN]), BUSY);
    desk.use(({ liftCard }) => liftCard('wood'));
    desk.show(viewOn(0, [OWN]));
    desk.use(({ sendDraft }) => sendDraft());
    expect(desk.listSent()).toEqual([WITHDRAW]);
    desk.finishLast();
    expect(desk.listSent()).toEqual([WITHDRAW, { ...SENT_TERMS, give: { wood: 2 } }]);
    desk.finishLast();
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('withdraws the open offer and drops the draft on cancel, and sends nothing with none open', () => {
    const desk = openDesk(viewOn(0, [OWN]));
    desk.use(({ liftCard }) => liftCard('wood'));
    desk.use(({ cancel }) => cancel());
    expect(desk.listSent()).toEqual([WITHDRAW, WITHDRAW]);
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
    const alone = openDesk(viewOn(0));
    draftTerms(alone);
    alone.use(({ cancel }) => cancel());
    expect(alone.listSent()).toEqual([]);
    expect(alone.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('withdraws the open offer when asked, and keeps no draft of it', () => {
    const desk = openDesk(viewOn(0, [OWN]));
    desk.use(({ withdraw }) => withdraw());
    expect(desk.listSent()).toEqual([WITHDRAW]);
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('answers the offer it received, and drops the counter-offer begun on it once answered', () => {
    const desk = openDesk(viewOn(1, [INCOMING]));
    expect(desk.read()).toMatchObject({ moment: { kind: 'incoming-offer' }, offer: INCOMING });
    desk.use(({ liftCard }) => liftCard('wood'));
    expect(desk.read().draft.give).toEqual({ wood: 1 });
    desk.use(({ answer }) => answer('refuse'));
    expect(desk.listSent()).toEqual([
      { type: 'answer-trade', offer: 8, answer: { kind: 'refuse' } },
    ]);
    desk.finishLast();
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('answers nothing when no offer is open', () => {
    const desk = openDesk(viewOn(0));
    desk.use(({ answer }) => answer('accept'));
    expect(desk.listSent()).toEqual([]);
  });

  it('hides the offer it refuses while the refusal is under way', () => {
    const action: Action = { type: 'answer-trade', offer: 8, answer: { kind: 'refuse' } };
    const refusing = { isPending: true, variables: { action, revisionSeen: 1 } };
    const desk = openDesk(viewOn(1, [INCOMING]), refusing);
    expect(desk.read()).toMatchObject({ moment: { kind: 'none' }, offer: null });
  });

  it('forgets for good a counter-offer whose offer is gone', () => {
    const desk = openDesk(viewOn(1, [INCOMING]));
    desk.use(({ liftCard }) => liftCard('wood'));
    desk.show(viewOn(1));
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
    desk.show(viewOn(0));
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('sends the draft begun on a received offer as its counter-offer', () => {
    const desk = openDesk(viewOn(1, [INCOMING]));
    draftTerms(desk);
    desk.use(({ sendDraft }) => sendDraft());
    expect(desk.listSent()).toEqual([
      { type: 'answer-trade', offer: 8, answer: { kind: 'counter', ...TERMS } },
    ]);
    desk.finishLast();
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });

  it('trades with the bank and drops the draft once done, and does nothing without an exchange', () => {
    const exchange: Action = { type: 'trade-with-bank', ...TERMS };
    const desk = openDesk({ ...viewOn(0), legalActions: [exchange] });
    expect(desk.read().bankTrade).toBeNull();
    desk.use(({ tradeWithBank }) => tradeWithBank());
    expect(desk.listSent()).toEqual([]);
    draftTerms(desk);
    expect(desk.read().bankTrade).toEqual(exchange);
    desk.use(({ tradeWithBank }) => tradeWithBank());
    expect(desk.listSent()).toEqual([exchange]);
    desk.finishLast();
    expect(desk.read().draft).toEqual(EMPTY_DRAFT);
  });
});
