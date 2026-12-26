import type { DieFace } from '@domain/dice.types';
import type { BotLevel, BotStyle } from '@domain/game-settings.types';
import type { Reaction } from '@domain/views/live-message.types';
import type { GameIconName } from './game-icon-paths.core';
import type { IconSource, LucideIconName } from './game-icons.core';

export type InterfaceConcept =
  | 'back'
  | 'create'
  | 'join'
  | 'resume'
  | 'share'
  | 'copy'
  | 'leave'
  | 'next'
  | 'more'
  | 'close'
  | 'add-seat'
  | 'decrease'
  | 'increase'
  | 'mode-classic'
  | 'mode-rush'
  | 'expansion-sea'
  | 'expansion-cities'
  | 'dice-random'
  | 'dice-balanced'
  | 'point-target'
  | 'map-generated'
  | 'turn-timer'
  | 'connected'
  | 'disconnected'
  | 'open-lobby'
  | 'start'
  | 'waiting'
  | 'home'
  | 'reset'
  | 'auto-pick'
  | 'send-offer'
  | 'bank'
  | 'winner'
  | 'host'
  | 'spectator'
  | 'groups'
  | 'history'
  | 'settings'
  | 'account'
  | 'statistics'
  | 'rematch'
  | 'replay'
  | 'language'
  | 'pause'
  | 'clock'
  | 'build';

export type TableConcept =
  | `die.${DieFace}`
  | `bot-level.${BotLevel}`
  | `bot-style.${BotStyle}`
  | `reaction.${Reaction}`
  | `ui.${InterfaceConcept}`;

const game = (name: GameIconName): IconSource => ({ set: 'game-icons', name });
const lucide = (name: LucideIconName): IconSource => ({ set: 'lucide', name });

// @FollowsBlueprint core-lookup-table
export const TABLE_ICON_OF_CONCEPT: Readonly<Record<TableConcept, IconSource>> = {
  'die.1': game('dice-six-faces-one'),
  'die.2': game('dice-six-faces-two'),
  'die.3': game('dice-six-faces-three'),
  'die.4': game('dice-six-faces-four'),
  'die.5': game('dice-six-faces-five'),
  'die.6': game('dice-six-faces-six'),
  'bot-level.beginner': game('baby-face'),
  'bot-level.casual': game('person'),
  'bot-level.solid': game('brain'),
  'bot-level.expert': game('crowned-skull'),
  'bot-style.merchant': game('card-exchange'),
  'bot-style.builder': game('stone-tower'),
  'bot-style.cautious': game('checked-shield'),
  'reaction.cheer': game('party-flags'),
  'reaction.laugh': game('cheerful'),
  'reaction.wow': game('surprised'),
  'reaction.thanks': game('shaking-hands'),
  'reaction.sorry': game('broken-heart'),
  'reaction.grumble': game('angry-eyes'),
  'reaction.thinking': game('hourglass'),
  'reaction.well-played': game('thumb-up'),
  'ui.back': lucide('arrow-left'),
  'ui.create': lucide('plus'),
  'ui.join': lucide('log-in'),
  'ui.resume': lucide('play'),
  'ui.share': lucide('share-2'),
  'ui.copy': lucide('copy'),
  'ui.leave': lucide('log-out'),
  'ui.next': lucide('arrow-right'),
  'ui.more': lucide('chevron-right'),
  'ui.close': lucide('chevron-down'),
  'ui.add-seat': lucide('user-plus'),
  'ui.decrease': lucide('minus'),
  'ui.increase': lucide('plus'),
  'ui.mode-classic': lucide('timer'),
  'ui.mode-rush': lucide('zap'),
  'ui.expansion-sea': lucide('sailboat'),
  'ui.expansion-cities': lucide('castle'),
  'ui.dice-random': lucide('dices'),
  'ui.dice-balanced': game('card-random'),
  'ui.point-target': lucide('trophy'),
  'ui.map-generated': lucide('map'),
  'ui.turn-timer': lucide('hourglass'),
  'ui.connected': lucide('wifi'),
  'ui.disconnected': lucide('wifi-off'),
  'ui.open-lobby': lucide('door-open'),
  'ui.start': lucide('play'),
  'ui.waiting': lucide('hourglass'),
  'ui.home': lucide('house'),
  'ui.reset': lucide('rotate-ccw'),
  'ui.auto-pick': lucide('wand-sparkles'),
  'ui.send-offer': lucide('send'),
  'ui.bank': lucide('landmark'),
  'ui.winner': game('laurel-crown'),
  'ui.host': lucide('crown'),
  'ui.spectator': lucide('eye'),
  'ui.groups': lucide('users'),
  'ui.history': lucide('history'),
  'ui.settings': lucide('settings'),
  'ui.account': lucide('user-round'),
  'ui.statistics': lucide('chart-column'),
  'ui.rematch': lucide('repeat'),
  'ui.replay': lucide('rewind'),
  'ui.language': lucide('languages'),
  'ui.pause': lucide('pause'),
  'ui.clock': lucide('clock'),
  'ui.build': lucide('hammer'),
};
