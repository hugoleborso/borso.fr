import type { ActionType, Refusal } from '@domain/action.types';
import type { Commodity, Resource } from '@domain/board/board.types';
import type { ImprovementTrack, ProgressCardKind } from '@domain/cities/cities.types';
import type { DevelopmentCardKind } from '@domain/game-state.types';
import type { GameIconName } from './game-icon-paths.core';
import { TABLE_ICON_OF_CONCEPT, type TableConcept } from './table-icons.core';

export const LUCIDE_ICON_NAMES = [
  'arrow-down-left',
  'arrow-left',
  'arrow-right',
  'arrow-up-right',
  'ban',
  'castle',
  'chart-column',
  'check',
  'check-check',
  'chevron-down',
  'chevron-right',
  'clock',
  'copy',
  'crown',
  'dices',
  'door-open',
  'eye',
  'history',
  'hourglass',
  'house',
  'languages',
  'link-2-off',
  'lock',
  'log-in',
  'log-out',
  'map',
  'menu',
  'minus',
  'move',
  'package-x',
  'pause',
  'play',
  'plus',
  'repeat',
  'rewind',
  'rotate-ccw',
  'route',
  'sailboat',
  'scroll-text',
  'send',
  'settings',
  'share-2',
  'skip-forward',
  'smile-plus',
  'timer',
  'trash-2',
  'trophy',
  'undo-2',
  'user-plus',
  'user-round',
  'user-x',
  'users',
  'wand-sparkles',
  'wifi',
  'wifi-off',
  'x',
  'zap',
] as const;

export type LucideIconName = (typeof LUCIDE_ICON_NAMES)[number];

export type IconSource =
  | { readonly set: 'game-icons'; readonly name: GameIconName }
  | { readonly set: 'lucide'; readonly name: LucideIconName };

type MarkerConcept =
  | 'blocker'
  | 'pirate'
  | 'defender'
  | 'city-wall'
  | 'metropolis'
  | 'merchant'
  | 'port'
  | 'gold-field'
  | 'desert'
  | 'hidden-tile'
  | 'island-bonus'
  | 'victory-point'
  | 'hand'
  | 'road-length'
  | 'barbarians'
  | 'bot'
  | 'clock'
  | 'turn'
  | 'harvest-sort'
  | 'menu'
  | 'reaction'
  | 'log'
  | 'look'
  | 'accept'
  | 'refuse'
  | 'undo';

export type IconConcept =
  | `resource.${Resource}`
  | `commodity.${Commodity}`
  | `development-card.${DevelopmentCardKind}`
  | `progress-card.${ProgressCardKind}`
  | `track.${ImprovementTrack}`
  | `award.${'longest-road' | 'largest-army'}`
  | `action.${ActionType}`
  | `refusal.${Refusal}`
  | `marker.${MarkerConcept}`
  | TableConcept;

const game = (name: GameIconName): IconSource => ({ set: 'game-icons', name });
const lucide = (name: LucideIconName): IconSource => ({ set: 'lucide', name });

// @FollowsBlueprint core-lookup-table
export const ICON_OF_CONCEPT: Readonly<Record<IconConcept, IconSource>> = {
  'resource.wood': game('pine-tree'),
  'resource.brick': game('brick-wall'),
  'resource.wheat': game('wheat'),
  'resource.wool': game('ram-profile'),
  'resource.ore': game('ore'),
  'commodity.paper': game('scroll-unfurled'),
  'commodity.cloth': game('rolled-cloth'),
  'commodity.coin': game('two-coins'),
  'development-card.knight': game('mounted-knight'),
  'development-card.road-building': game('road'),
  'development-card.year-of-plenty': game('cornucopia'),
  'development-card.monopoly': game('crown-coin'),
  'development-card.victory-point': game('laurels-trophy'),
  'progress-card.choose-dice': game('dice-six-faces-five'),
  'progress-card.swap-number-tokens': game('swap-bag'),
  'progress-card.cheaper-improvement': game('upgrade'),
  'progress-card.free-city-wall': game('stone-wall'),
  'progress-card.double-wheat': game('wheat'),
  'progress-card.cheaper-city': game('village'),
  'progress-card.double-ore': game('minerals'),
  'progress-card.free-roads': game('road'),
  'progress-card.free-promotions': game('medal'),
  'progress-card.science-victory-point': game('crystal-ball'),
  'progress-card.forced-exchange': game('card-exchange'),
  'progress-card.take-from-leader': game('pay-money'),
  'progress-card.place-merchant': game('wooden-sign'),
  'progress-card.cheap-trades': game('trade'),
  'progress-card.resource-levy': game('wheelbarrow'),
  'progress-card.commodity-levy': game('money-stack'),
  'progress-card.blocker-sweep': game('cowled'),
  'progress-card.desert-defender': game('cactus'),
  'progress-card.remove-road': game('broken-shield'),
  'progress-card.displace-defender': game('crossed-swords'),
  'progress-card.sabotage': game('cloak-dagger'),
  'progress-card.spy': game('spy'),
  'progress-card.activate-all-defenders': game('rally-the-troops'),
  'progress-card.collect-gifts': game('gift-of-knowledge'),
  'progress-card.politics-victory-point': game('vertical-banner'),
  'track.science': game('aqueduct'),
  'track.trade': game('coins-pile'),
  'track.politics': game('military-fort'),
  'award.longest-road': game('road'),
  'award.largest-army': game('checked-shield'),
  'action.place-settlement': game('house'),
  'action.place-road': game('road'),
  'action.place-city': game('castle'),
  'action.buy-development-card': game('card-random'),
  'action.play-development-card': game('card-play'),
  'action.roll': game('dice-six-faces-five'),
  'action.discard': lucide('trash-2'),
  'action.move-blocker': game('cowled'),
  'action.steal': game('hood'),
  'action.offer-trade': game('trade'),
  'action.answer-trade': lucide('check-check'),
  'action.confirm-trade': lucide('check'),
  'action.withdraw-trade': lucide('undo-2'),
  'action.trade-with-bank': game('card-exchange'),
  'action.end-turn': game('next-button'),
  'action.pass-build-window': lucide('skip-forward'),
  'action.vote-done': lucide('check'),
  'action.place-ship': lucide('sailboat'),
  'action.move-ship': lucide('sailboat'),
  'action.choose-gold': game('gold-nuggets'),
  'action.improve-city': game('upgrade'),
  'action.build-city-wall': game('stone-wall'),
  'action.build-defender': game('visored-helm'),
  'action.activate-defender': game('sword-brandish'),
  'action.promote-defender': game('medal'),
  'action.move-defender': lucide('move'),
  'action.displace-defender': game('crossed-swords'),
  'action.chase-blocker': game('crossed-swords'),
  'action.play-progress-card': game('open-book'),
  'action.discard-progress-card': lucide('trash-2'),
  'action.choose-aqueduct-resource': game('aqueduct'),
  'action.choose-pillaged-city': game('castle-ruins'),
  'action.relocate-defender': lucide('move'),
  'action.choose-progress-reward': game('open-book'),
  'action.give-commodity': game('swap-bag'),
  'action.give-cards': lucide('arrow-up-right'),
  'action.take-cards': lucide('arrow-down-left'),
  'action.take-progress-card': game('spy'),
  'action.remove-defender': game('broken-shield'),
  'action.place-deserted-defender': game('visored-helm'),
  'refusal.wrong-phase': lucide('clock'),
  'refusal.not-your-turn': game('sands-of-time'),
  'refusal.seat-not-yours': lucide('user-x'),
  'refusal.not-host': lucide('crown'),
  'refusal.not-enough-seats': lucide('users'),
  'refusal.game-finished': game('trophy-cup'),
  'refusal.insufficient-resources': game('poker-hand'),
  'refusal.bank-empty': game('chest'),
  'refusal.deck-empty': game('card-random'),
  'refusal.no-pieces-left': lucide('package-x'),
  'refusal.spot-taken': lucide('ban'),
  'refusal.spot-not-legal': lucide('ban'),
  'refusal.distance-rule': game('house'),
  'refusal.not-connected-to-network': lucide('link-2-off'),
  'refusal.not-your-piece': lucide('user-x'),
  'refusal.blocker-must-move': game('cowled'),
  'refusal.blocker-inactive': game('cowled'),
  'refusal.friendly-blocker-protects': game('checked-shield'),
  'refusal.invalid-steal-target': game('hood'),
  'refusal.invalid-discard': lucide('trash-2'),
  'refusal.card-not-playable': game('card-play'),
  'refusal.invalid-trade': game('trade'),
  'refusal.rate-not-met': game('card-exchange'),
  'refusal.trade-closed': lucide('lock'),
  'refusal.not-a-recipient': lucide('user-x'),
  'refusal.partner-has-not-accepted': game('hourglass'),
  'refusal.already-voted': lucide('check-check'),
  'refusal.not-coastal': game('anchor'),
  'refusal.ship-not-movable': lucide('sailboat'),
  'refusal.pirate-blocks': game('rock'),
  'refusal.invalid-choice': lucide('ban'),
  'refusal.improvement-maxed': game('upgrade'),
  'refusal.city-required': game('castle'),
  'refusal.wall-limit-reached': game('stone-wall'),
  'refusal.defender-not-allowed': game('visored-helm'),
  'refusal.defender-inactive': game('visored-helm'),
  'refusal.defender-already-acted': game('sword-brandish'),
  'refusal.defender-level-maxed': game('medal'),
  'refusal.nothing-to-decide': lucide('x'),
  'marker.blocker': game('cowled'),
  'marker.pirate': game('rock'),
  'marker.defender': game('visored-helm'),
  'marker.city-wall': game('stone-wall'),
  'marker.metropolis': game('castle'),
  'marker.merchant': game('wooden-sign'),
  'marker.port': game('galleon'),
  'marker.gold-field': game('gold-nuggets'),
  'marker.desert': game('cactus'),
  'marker.hidden-tile': game('fog'),
  'marker.island-bonus': game('island'),
  'marker.victory-point': game('laurel-crown'),
  'marker.hand': game('poker-hand'),
  'marker.road-length': lucide('route'),
  'marker.barbarians': game('drakkar'),
  'marker.bot': game('vintage-robot'),
  'marker.clock': game('sands-of-time'),
  'marker.turn': lucide('play'),
  'marker.harvest-sort': game('podium-winner'),
  'marker.menu': lucide('menu'),
  'marker.reaction': lucide('smile-plus'),
  'marker.log': lucide('scroll-text'),
  'marker.look': lucide('eye'),
  'marker.accept': lucide('check'),
  'marker.refuse': lucide('x'),
  'marker.undo': lucide('undo-2'),
  ...TABLE_ICON_OF_CONCEPT,
};

export function isLucideSource(
  source: IconSource,
): source is Extract<IconSource, { readonly set: 'lucide' }> {
  return source.set === 'lucide';
}

export function listGameIconNames(): GameIconName[] {
  const names = Object.values(ICON_OF_CONCEPT).flatMap((source) =>
    source.set === 'game-icons' ? [source.name] : [],
  );
  return [...new Set(names)].toSorted();
}
