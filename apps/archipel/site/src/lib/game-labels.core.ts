import type { Refusal } from '@domain/action.types';
import type { Resource } from '@domain/board/board.types';
import type { BotLevel, BotStyle, Mode, PlayerColour } from '@domain/game-settings.types';
import type { DevelopmentCardKind } from '@domain/game-state.types';
import type { Purchase } from '@domain/rules/build-cost.core';
import type { Reaction } from '@domain/views/live-message.types';
import type { CornerAction } from './game-screen.core';
import type { LogFilter, LogSentence } from './log-entries.core';

export type ShareOutcome = 'shared' | 'copied' | 'failed';

const RESOURCE_LABEL_KEY = {
  wood: 'resource.wood',
  brick: 'resource.brick',
  wheat: 'resource.wheat',
  wool: 'resource.wool',
  ore: 'resource.ore',
} as const satisfies Readonly<Record<Resource, string>>;

// @FollowsBlueprint core-label-key
export function selectResourceLabelKey(resource: Resource) {
  return RESOURCE_LABEL_KEY[resource];
}

const BUILD_LABEL_KEY = {
  road: 'build.road',
  settlement: 'build.settlement',
  city: 'build.city',
  'development-card': 'build.development-card',
} as const satisfies Readonly<Record<Purchase, string>>;

export function selectBuildLabelKey(purchase: Purchase) {
  return BUILD_LABEL_KEY[purchase];
}

const CORNER_LABEL_KEY = {
  roll: 'corner.roll',
  'end-turn': 'corner.end-turn',
  'pass-build-window': 'corner.pass-build-window',
  'place-settlement': 'corner.place-settlement',
  'place-road': 'corner.place-road',
  wait: 'corner.wait',
} as const satisfies Readonly<Record<CornerAction['kind'], string>>;

export function selectCornerLabelKey(kind: CornerAction['kind']) {
  return CORNER_LABEL_KEY[kind];
}

const DEVELOPMENT_LABEL_KEY = {
  knight: 'development.knight',
  'road-building': 'development.road-building',
  'year-of-plenty': 'development.year-of-plenty',
  monopoly: 'development.monopoly',
  'victory-point': 'development.victory-point',
} as const satisfies Readonly<Record<DevelopmentCardKind, string>>;

export function selectDevelopmentLabelKey(kind: DevelopmentCardKind) {
  return DEVELOPMENT_LABEL_KEY[kind];
}

const REACTION_LABEL_KEY = {
  cheer: 'reaction.cheer',
  laugh: 'reaction.laugh',
  wow: 'reaction.wow',
  thanks: 'reaction.thanks',
  sorry: 'reaction.sorry',
  grumble: 'reaction.grumble',
  thinking: 'reaction.thinking',
  'well-played': 'reaction.well-played',
} as const satisfies Readonly<Record<Reaction, string>>;

export function selectReactionLabelKey(reaction: Reaction) {
  return REACTION_LABEL_KEY[reaction];
}

const BOT_LABEL_KEY = {
  beginner: 'bot.beginner',
  casual: 'bot.casual',
  solid: 'bot.solid',
  expert: 'bot.expert',
} as const satisfies Readonly<Record<BotLevel, string>>;

export function selectBotLabelKey(level: BotLevel) {
  return BOT_LABEL_KEY[level];
}

const BOT_STYLE_LABEL_KEY = {
  merchant: 'style.merchant',
  builder: 'style.builder',
  cautious: 'style.cautious',
} as const satisfies Readonly<Record<BotStyle, string>>;

export function selectBotStyleLabelKey(style: BotStyle) {
  return BOT_STYLE_LABEL_KEY[style];
}

const COLOUR_LABEL_KEY = {
  red: 'colour.red',
  blue: 'colour.blue',
  orange: 'colour.orange',
  white: 'colour.white',
  green: 'colour.green',
  purple: 'colour.purple',
} as const satisfies Readonly<Record<PlayerColour, string>>;

export function selectColourLabelKey(colour: PlayerColour) {
  return COLOUR_LABEL_KEY[colour];
}

const MODE_LABEL_KEY = {
  classic: 'mode.classic',
  rush: 'mode.rush',
} as const satisfies Readonly<Record<Mode, string>>;

export function selectModeLabelKey(mode: Mode) {
  return MODE_LABEL_KEY[mode];
}

const SHARE_OUTCOME_LABEL_KEY = {
  shared: 'share.shared',
  copied: 'share.copied',
  failed: 'share.failed',
} as const satisfies Readonly<Record<ShareOutcome, string>>;

export function selectShareOutcomeLabelKey(outcome: ShareOutcome) {
  return SHARE_OUTCOME_LABEL_KEY[outcome];
}

const LOG_FILTER_LABEL_KEY = {
  all: 'filter.all',
  dice: 'filter.dice',
  trades: 'filter.trades',
  builds: 'filter.builds',
} as const satisfies Readonly<Record<LogFilter, string>>;

export function selectLogFilterLabelKey(filter: LogFilter) {
  return LOG_FILTER_LABEL_KEY[filter];
}

const SENTENCE_LABEL_KEY = {
  roll: 'sentence.roll',
  'place-settlement': 'sentence.place-settlement',
  'place-road': 'sentence.place-road',
  'place-city': 'sentence.place-city',
  'buy-development-card': 'sentence.buy-development-card',
  'play-development-card': 'sentence.play-development-card',
  discard: 'sentence.discard',
  'move-blocker': 'sentence.move-blocker',
  steal: 'sentence.steal',
  'offer-trade': 'sentence.offer-trade',
  'answer-trade': 'sentence.answer-trade',
  'confirm-trade': 'sentence.confirm-trade',
  'withdraw-trade': 'sentence.withdraw-trade',
  'trade-with-bank': 'sentence.trade-with-bank',
  'end-turn': 'sentence.end-turn',
  'pass-build-window': 'sentence.pass-build-window',
  'game-started': 'sentence.game-started',
  'seat-taken-over': 'sentence.seat-taken-over',
  'seat-resumed': 'sentence.seat-resumed',
  other: 'sentence.other',
} as const satisfies Readonly<Record<LogSentence, string>>;

export function selectSentenceLabelKey(sentence: LogSentence) {
  return SENTENCE_LABEL_KEY[sentence];
}

const REFUSAL_LABEL_KEY = {
  'wrong-phase': 'refusal.wrong-phase',
  'not-your-turn': 'refusal.not-your-turn',
  'seat-not-yours': 'refusal.seat-not-yours',
  'not-host': 'refusal.not-host',
  'not-enough-seats': 'refusal.not-enough-seats',
  'game-finished': 'refusal.game-finished',
  'insufficient-resources': 'refusal.insufficient-resources',
  'bank-empty': 'refusal.bank-empty',
  'deck-empty': 'refusal.deck-empty',
  'no-pieces-left': 'refusal.no-pieces-left',
  'spot-taken': 'refusal.spot-taken',
  'spot-not-legal': 'refusal.spot-not-legal',
  'distance-rule': 'refusal.distance-rule',
  'not-connected-to-network': 'refusal.not-connected-to-network',
  'not-your-piece': 'refusal.not-your-piece',
  'blocker-must-move': 'refusal.blocker-must-move',
  'blocker-inactive': 'refusal.blocker-inactive',
  'friendly-blocker-protects': 'refusal.friendly-blocker-protects',
  'invalid-steal-target': 'refusal.invalid-steal-target',
  'invalid-discard': 'refusal.invalid-discard',
  'card-not-playable': 'refusal.card-not-playable',
  'invalid-trade': 'refusal.invalid-trade',
  'rate-not-met': 'refusal.rate-not-met',
  'trade-closed': 'refusal.trade-closed',
  'not-a-recipient': 'refusal.not-a-recipient',
  'partner-has-not-accepted': 'refusal.partner-has-not-accepted',
  'already-voted': 'refusal.already-voted',
  'not-coastal': 'refusal.not-coastal',
  'ship-not-movable': 'refusal.ship-not-movable',
  'pirate-blocks': 'refusal.pirate-blocks',
  'invalid-choice': 'refusal.invalid-choice',
  'improvement-maxed': 'refusal.improvement-maxed',
  'city-required': 'refusal.city-required',
  'wall-limit-reached': 'refusal.wall-limit-reached',
  'defender-not-allowed': 'refusal.defender-not-allowed',
  'defender-inactive': 'refusal.defender-inactive',
  'defender-already-acted': 'refusal.defender-already-acted',
  'defender-level-maxed': 'refusal.defender-level-maxed',
  'nothing-to-decide': 'refusal.nothing-to-decide',
} as const satisfies Readonly<Record<Refusal, string>>;

export function selectRefusalLabelKey(refusal: Refusal) {
  return REFUSAL_LABEL_KEY[refusal];
}
