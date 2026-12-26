import type { Refusal } from '@domain/action.types';
import type { EventDieFace, ImprovementTrack, ProgressCardKind } from '@domain/cities/cities.types';
import type { HandCard, Resource } from '@domain/board/board.types';
import type { BotLevel, BotStyle, Mode, PlayerColour } from '@domain/game-settings.types';
import type { DevelopmentCardKind, TakeoverReason } from '@domain/game-state.types';
import type { BuiltPiece, Reaction } from '@domain/views/live-message.types';
import type { BuildChoice } from './build-choices.core';
import type { CardRefusal } from './card-refusal.core';
import type { ShownCorner } from './game-screen.core';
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

const CARD_LABEL_KEY = {
  ...RESOURCE_LABEL_KEY,
  paper: 'commodity.paper',
  cloth: 'commodity.cloth',
  coin: 'commodity.coin',
} as const satisfies Readonly<Record<HandCard, string>>;

export function selectCardLabelKey(card: HandCard) {
  return CARD_LABEL_KEY[card];
}

const BUILD_LABEL_KEY = {
  road: 'build.road',
  ship: 'build.ship',
  settlement: 'build.settlement',
  city: 'build.city',
  'development-card': 'build.development-card',
  'city-wall': 'build.city-wall',
  defender: 'build.defender',
} as const satisfies Readonly<Record<BuildChoice, string>>;

const EVENT_DIE_LABEL_KEY = {
  barbarians: 'dice.event.barbarians',
  science: 'dice.event.science',
  trade: 'dice.event.trade',
  politics: 'dice.event.politics',
} as const satisfies Readonly<Record<EventDieFace, string>>;

export function selectEventDieLabelKey(face: EventDieFace) {
  return EVENT_DIE_LABEL_KEY[face];
}

const STACK_LABEL_KEY = {
  development: 'development.title',
  progress: 'progress.title',
} as const;

export function selectStackLabelKey(kind: keyof typeof STACK_LABEL_KEY) {
  return STACK_LABEL_KEY[kind];
}

const TRACK_LABEL_KEY = {
  science: 'track.science',
  trade: 'track.trade',
  politics: 'track.politics',
} as const satisfies Readonly<Record<ImprovementTrack, string>>;

export function selectTrackLabelKey(track: ImprovementTrack) {
  return TRACK_LABEL_KEY[track];
}

export function selectProgressLabelKey(kind: ProgressCardKind): `progress.${ProgressCardKind}` {
  return `progress.${kind}`;
}

export function selectProgressHelpKey(kind: ProgressCardKind): `progress.help.${ProgressCardKind}` {
  return `progress.help.${kind}`;
}

export function selectBuildLabelKey(choice: BuildChoice) {
  return BUILD_LABEL_KEY[choice];
}

export function selectBuiltLabelKey(piece: BuiltPiece) {
  return piece === 'improvement' ? 'build.improvement' : BUILD_LABEL_KEY[piece];
}

const TAKEOVER_LABEL_KEY = {
  absent: 'resume.reason.absent',
  'turn-timer': 'resume.reason.turn-timer',
} as const satisfies Readonly<Record<TakeoverReason, string>>;

export function selectTakeoverLabelKey(reason: TakeoverReason) {
  return TAKEOVER_LABEL_KEY[reason];
}

const CORNER_LABEL_KEY = {
  roll: 'corner.roll',
  'end-turn': 'corner.end-turn',
  'pass-build-window': 'corner.pass-build-window',
  'place-settlement': 'corner.place-settlement',
  'place-road': 'corner.place-road',
  'vote-done': 'corner.vote-done',
  voted: 'corner.voted',
  paused: 'corner.paused',
} as const satisfies Readonly<Record<ShownCorner['kind'], string>>;

export function selectCornerLabelKey(kind: ShownCorner['kind']) {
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

export function selectDevelopmentHelpKey(
  kind: DevelopmentCardKind,
): `development.help.${DevelopmentCardKind}` {
  return `development.help.${kind}`;
}

export function selectCardRefusalLabelKey(refusal: CardRefusal): `cardRefusal.${CardRefusal}` {
  return `cardRefusal.${refusal}`;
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
  beginner: 'bot.level.beginner',
  casual: 'bot.level.casual',
  solid: 'bot.level.solid',
  expert: 'bot.level.expert',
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

export function selectSentenceLabelKey(sentence: LogSentence): `sentence.${LogSentence}` {
  return `sentence.${sentence}`;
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
