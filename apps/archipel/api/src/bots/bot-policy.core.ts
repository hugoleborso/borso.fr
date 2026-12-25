import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action } from '@domain/action.types';
import type { HandCardCounts } from '@domain/board/board.types';
import type { BotLevel, BotProfile, BotStyle } from '@domain/game-settings.types';
import type { TradeAnswer } from '@domain/game-state.types';
import type { TradeTerms } from '@domain/rules/trade.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { projectAction } from './bot-position.core';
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
  canPartnerWinAfter,
  proposeOneOffer,
  selectListedAnswer,
  settleOwnOffers,
} from './bot-trade.core';
import { findOwnDecision, listOffersAwaitingOwnAnswer } from './bot-view.core';
import { chooseCasualMove, chooseCasualOption } from './casual-bot.core';
import { answerCasually } from './casual-trade.core';
import { projectExpertAction } from './expert-projection.core';
import { chooseExpertMove } from './expert-search.core';
import { chooseSolidMove } from './solid-bot.core';

export interface BotPolicy {
  readonly discard: (view: SeatView, count: number, draw: RandomDraw) => HandCardCounts;
  readonly chooseOption: (
    view: SeatView,
    options: readonly Action[],
    draw: RandomDraw,
  ) => Action | undefined;
  readonly answerOffer: (view: SeatView, terms: TradeTerms) => TradeAnswer['kind'];
  readonly proposeOffer: (view: SeatView) => Action | null;
  readonly chooseMove: (view: SeatView, draw: RandomDraw) => Action | null;
}

const BEGINNER_POLICY: BotPolicy = {
  discard: discardAtRandom,
  chooseOption: (_view, options, draw) => pickAtRandom(options, draw),
  answerOffer: (_view, terms) => answerByCount(terms),
  proposeOffer: () => null,
  chooseMove: chooseBeginnerMove,
};

function createGreedyPolicy(style: BotStyle): Omit<BotPolicy, 'chooseMove'> {
  return {
    discard: (view, count) => discardByValue(view, count, style, projectAction),
    chooseOption: (view, options) => chooseOptionByValue(view, options, style),
    answerOffer: (view, terms) => answerByValue(view, terms, style),
    proposeOffer: proposeOneOffer,
  };
}

function createCasualPolicy(style: BotStyle): BotPolicy {
  return {
    ...createGreedyPolicy(style),
    chooseOption: (view, options) => chooseCasualOption(view, options, style),
    answerOffer: (view, terms) => answerCasually(view, terms, style),
    chooseMove: (view, draw) => chooseCasualMove(view, style, draw),
  };
}

function createSolidPolicy(style: BotStyle): BotPolicy {
  return {
    ...createGreedyPolicy(style),
    chooseMove: (view, draw) => chooseSolidMove(view, style, draw),
  };
}

function createExpertPolicy(style: BotStyle): BotPolicy {
  return {
    ...createGreedyPolicy(style),
    discard: (view, count) => discardByValue(view, count, style, projectExpertAction),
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
  const answer = canPartnerWinAfter(view, offer.from, offer)
    ? 'refuse'
    : policy.answerOffer(view, offer);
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
    settleOwnOffers(view, (terms) => policy.answerOffer(view, terms)) ??
    policy.proposeOffer(view) ??
    policy.chooseMove(view, draw)
  );
}
