import type { BotStyle } from '@domain/game-settings.types';
import type { TradeAnswer, TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { answerByValue } from './bot-trade.core';
import { isFeedingTheLeader } from './solid-threat.core';

// @FollowsBlueprint core-decision
export function answerAsSolid(
  view: SeatView,
  offer: TradeOffer,
  style: BotStyle,
): TradeAnswer['kind'] {
  return isFeedingTheLeader(view, offer.from) ? 'refuse' : answerByValue(view, offer, style);
}
