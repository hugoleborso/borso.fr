import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import type { HandCardCounts } from '@domain/board/board.types';
import type { BotLevel, BotProfile, BotStyle } from '@domain/game-settings.types';
import type { TradeAnswer, TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { chooseBeginnerMove } from './beginner-bot.core';
import {
  chooseOptionByValue,
  discardAtRandom,
  discardByValue,
  pickAtRandom,
} from './bot-decision.core';
import {
  answerByCount,
  answerByValue,
  isNearTarget,
  proposeOneOffer,
  selectListedAnswer,
  settleOwnOffers,
} from './bot-trade.core';
import { findOwnDecision, listOffersAwaitingOwnAnswer } from './bot-view.core';
import { chooseCasualMove } from './casual-bot.core';
import { chooseExpertMove } from './expert-search.core';
import { chooseSolidMove } from './solid-bot.core';
import { chooseSolidOption } from './solid-threat.core';
import { answerAsSolid } from './solid-trade.core';

export interface BotPolicy {
  readonly discard: (view: SeatView, count: number, draw: RandomDraw) => HandCardCounts;
  readonly chooseOption: (
    view: SeatView,
    options: readonly Action[],
    draw: RandomDraw,
  ) => Action | undefined;
  readonly answerOffer: (view: SeatView, offer: TradeOffer) => TradeAnswer['kind'];
  readonly proposeOffer: (view: SeatView) => Action | null;
  readonly chooseMove: (view: SeatView, draw: RandomDraw) => Action | null;
}

const BEGINNER_POLICY: BotPolicy = {
  discard: discardAtRandom,
  chooseOption: (_view, options, draw) => pickAtRandom(options, draw),
  answerOffer: (_view, offer) => answerByCount(offer),
  proposeOffer: () => null,
  chooseMove: chooseBeginnerMove,
};

function createCasualPolicy(style: BotStyle): BotPolicy {
  return {
    discard: (view, count) => discardByValue(view, count, style),
    chooseOption: (view, options) => chooseOptionByValue(view, options, style),
    answerOffer: (view, offer) => answerByValue(view, offer, style),
    proposeOffer: proposeOneOffer,
    chooseMove: (view, draw) => chooseCasualMove(view, style, draw),
  };
}

function createSolidPolicy(style: BotStyle): BotPolicy {
  return {
    discard: (view, count) => discardByValue(view, count, style),
    chooseOption: (view, options) => chooseSolidOption(view, options, style),
    answerOffer: (view, offer) => answerAsSolid(view, offer, style),
    proposeOffer: proposeOneOffer,
    chooseMove: (view, draw) => chooseSolidMove(view, style, draw),
  };
}

function createExpertPolicy(style: BotStyle): BotPolicy {
  return {
    ...createSolidPolicy(style),
    chooseMove: (view, draw) => chooseExpertMove(view, style, draw),
  };
}

const POLICY_OF_LEVEL: Readonly<Record<BotLevel, (style: BotStyle) => BotPolicy>> = {
  beginner: () => BEGINNER_POLICY,
  casual: createCasualPolicy,
  solid: createSolidPolicy,
  expert: createExpertPolicy,
};

function answerOwnDecision(view: SeatView, policy: BotPolicy, draw: RandomDraw): Action | null {
  const decision = findOwnDecision(view);
  if (decision === undefined) return null;
  if (decision.kind === 'discard') {
    return { type: 'discard', cards: policy.discard(view, decision.count, draw) };
  }
  const options = view.legalActions.filter((action) => action.type === decision.kind);
  return policy.chooseOption(view, options, draw) ?? null;
}

function answerAwaitingOffer(view: SeatView, policy: BotPolicy): Action | null {
  const offer = listOffersAwaitingOwnAnswer(view)[0];
  if (offer === undefined) return null;
  const answer = isNearTarget(view, offer) ? 'refuse' : policy.answerOffer(view, offer);
  return selectListedAnswer(view, offer, answer);
}

// @FollowsBlueprint core-decision
export function decideBotAction(
  view: SeatView,
  profile: BotProfile,
  draw: RandomDraw,
): Action | null {
  const policy = POLICY_OF_LEVEL[profile.level](profile.style);
  return (
    answerOwnDecision(view, policy, draw) ??
    answerAwaitingOffer(view, policy) ??
    settleOwnOffers(view) ??
    policy.proposeOffer(view) ??
    policy.chooseMove(view, draw)
  );
}
