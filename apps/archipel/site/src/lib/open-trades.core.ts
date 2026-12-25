import type { OfferId, TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import type { SentPlay } from './game-hand.core';
import { isOfferable, selectOwnSeat, selectTradeMoment } from './game-screen.core';
import { isDraftStarted, type TradeDraft } from './trade-draft.core';

function readRefusalUnderWay({ isPending, variables }: SentPlay): OfferId | null {
  const action = variables?.action;
  if (!isPending || action?.type !== 'answer-trade') return null;
  return action.answer.kind === 'refuse' ? action.offer : null;
}

// @FollowsBlueprint core-view-projection
export function showOpenTrades(view: SeatView, sent: SentPlay, draft: TradeDraft): SeatView {
  const refused = readRefusalUnderWay(sent);
  const own = isDraftStarted(draft) ? selectOwnSeat(view) : null;
  const trades = view.trades.filter((offer) => offer.id !== refused && offer.from !== own);
  return { ...view, trades };
}

export function isDraftOutdated(view: SeatView, draft: TradeDraft): boolean {
  if (!isDraftStarted(draft) || isOfferable(view)) return false;
  const isOwnTurn = view.turn?.seat === selectOwnSeat(view);
  return !isOwnTurn && selectTradeMoment(view).kind === 'none';
}

export function readEditedTerms(openOffer: TradeOffer | null, draft: TradeDraft): TradeDraft {
  if (openOffer === null || isDraftStarted(draft)) return draft;
  return { give: openOffer.give, receive: openOffer.receive };
}
