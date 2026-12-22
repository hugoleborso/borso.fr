import type {
  Commodity,
  EdgeId,
  HandCardCounts,
  Resource,
  TileId,
  VertexId,
} from '../board/board.types';
import type { DicePair } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';

export const IMPROVEMENT_TRACKS = ['science', 'trade', 'politics'] as const;
export type ImprovementTrack = (typeof IMPROVEMENT_TRACKS)[number];

export const EVENT_DIE_FACES = ['barbarians', ...IMPROVEMENT_TRACKS] as const;
export type EventDieFace = (typeof EVENT_DIE_FACES)[number];

export const DEFENDER_LEVELS = ['basic', 'strong', 'mighty'] as const;
export type DefenderLevel = (typeof DEFENDER_LEVELS)[number];

export const PROGRESS_CARDS = {
  science: [
    'choose-dice',
    'swap-number-tokens',
    'cheaper-improvement',
    'free-city-wall',
    'double-wheat',
    'cheaper-city',
    'double-ore',
    'free-roads',
    'free-promotions',
    'science-victory-point',
  ],
  trade: [
    'forced-exchange',
    'take-from-leader',
    'place-merchant',
    'cheap-trades',
    'resource-levy',
    'commodity-levy',
  ],
  politics: [
    'blocker-sweep',
    'desert-defender',
    'remove-road',
    'displace-defender',
    'sabotage',
    'spy',
    'activate-all-defenders',
    'collect-gifts',
    'politics-victory-point',
  ],
} as const satisfies Readonly<Record<ImprovementTrack, readonly string[]>>;

export type ProgressCardKind = (typeof PROGRESS_CARDS)[ImprovementTrack][number];

export type ProgressCardCounts = Readonly<Partial<Record<ProgressCardKind, number>>>;

export type ProgressCardPlay =
  | { readonly kind: 'choose-dice'; readonly dice: DicePair }
  | { readonly kind: 'swap-number-tokens'; readonly tiles: readonly [TileId, TileId] }
  | { readonly kind: 'cheaper-improvement'; readonly track: ImprovementTrack }
  | { readonly kind: 'free-city-wall'; readonly vertex: VertexId }
  | { readonly kind: 'double-wheat' }
  | { readonly kind: 'cheaper-city'; readonly vertex: VertexId }
  | { readonly kind: 'double-ore' }
  | { readonly kind: 'free-roads' }
  | { readonly kind: 'free-promotions'; readonly defenders: readonly VertexId[] }
  | { readonly kind: 'forced-exchange' }
  | { readonly kind: 'take-from-leader'; readonly victim: SeatIndex }
  | { readonly kind: 'place-merchant'; readonly tile: TileId }
  | { readonly kind: 'cheap-trades'; readonly card: Resource | Commodity }
  | { readonly kind: 'resource-levy'; readonly resource: Resource }
  | { readonly kind: 'commodity-levy'; readonly commodity: Commodity }
  | { readonly kind: 'blocker-sweep'; readonly tile: TileId }
  | { readonly kind: 'desert-defender'; readonly victim: SeatIndex }
  | { readonly kind: 'remove-road'; readonly edge: EdgeId }
  | { readonly kind: 'displace-defender'; readonly defender: VertexId }
  | { readonly kind: 'sabotage' }
  | { readonly kind: 'spy'; readonly victim: SeatIndex }
  | { readonly kind: 'activate-all-defenders' }
  | { readonly kind: 'collect-gifts' };

// @FollowsBlueprint domain-types-module
export interface Defender {
  readonly vertex: VertexId;
  readonly seat: SeatIndex;
  readonly level: DefenderLevel;
  readonly isActive: boolean;
  readonly hasActedThisTurn: boolean;
}

export interface Metropolis {
  readonly track: ImprovementTrack;
  readonly vertex: VertexId;
  readonly seat: SeatIndex;
}

export interface Merchant {
  readonly tile: TileId;
  readonly seat: SeatIndex;
}

export interface CitiesSeatState {
  readonly seat: SeatIndex;
  readonly improvements: Readonly<Record<ImprovementTrack, number>>;
  readonly progressCards: ProgressCardCounts;
  readonly progressVictoryPoints: number;
  readonly defenderOfTheRealmPoints: number;
  readonly cheapTradeCard: Resource | Commodity | null;
}

export interface CitiesState {
  readonly barbarianPosition: number;
  readonly barbarianAttacks: number;
  readonly seats: readonly CitiesSeatState[];
  readonly defenders: readonly Defender[];
  readonly cityWalls: readonly VertexId[];
  readonly metropolises: readonly Metropolis[];
  readonly merchant: Merchant | null;
  readonly chosenDice: DicePair | null;
  readonly progressDecks: Readonly<Record<ImprovementTrack, ProgressCardCounts>>;
}

export type CitiesDecision =
  | {
      readonly kind: 'choose-pillaged-city';
      readonly seat: SeatIndex;
      readonly cities: readonly VertexId[];
    }
  | {
      readonly kind: 'relocate-defender';
      readonly seat: SeatIndex;
      readonly from: VertexId;
      readonly level: DefenderLevel;
    }
  | { readonly kind: 'discard-progress-card'; readonly seat: SeatIndex }
  | { readonly kind: 'choose-aqueduct-resource'; readonly seat: SeatIndex }
  | { readonly kind: 'choose-progress-reward'; readonly seat: SeatIndex }
  | { readonly kind: 'give-commodity'; readonly seat: SeatIndex; readonly to: SeatIndex }
  | {
      readonly kind: 'give-cards';
      readonly seat: SeatIndex;
      readonly to: SeatIndex;
      readonly count: number;
    }
  | {
      readonly kind: 'take-cards';
      readonly seat: SeatIndex;
      readonly from: SeatIndex;
      readonly count: number;
    }
  | { readonly kind: 'take-progress-card'; readonly seat: SeatIndex; readonly from: SeatIndex }
  | { readonly kind: 'remove-defender'; readonly seat: SeatIndex; readonly for: SeatIndex }
  | {
      readonly kind: 'place-deserted-defender';
      readonly seat: SeatIndex;
      readonly level: DefenderLevel;
    };

export type CitiesAction =
  | { readonly type: 'improve-city'; readonly track: ImprovementTrack }
  | { readonly type: 'build-city-wall'; readonly vertex: VertexId }
  | { readonly type: 'build-defender'; readonly vertex: VertexId }
  | { readonly type: 'activate-defender'; readonly vertex: VertexId }
  | { readonly type: 'promote-defender'; readonly vertex: VertexId }
  | { readonly type: 'move-defender'; readonly from: VertexId; readonly to: VertexId }
  | { readonly type: 'displace-defender'; readonly from: VertexId; readonly to: VertexId }
  | { readonly type: 'chase-blocker'; readonly defender: VertexId }
  | { readonly type: 'play-progress-card'; readonly card: ProgressCardPlay }
  | { readonly type: 'discard-progress-card'; readonly card: ProgressCardKind | null }
  | { readonly type: 'choose-aqueduct-resource'; readonly resource: Resource }
  | { readonly type: 'choose-pillaged-city'; readonly vertex: VertexId }
  | { readonly type: 'relocate-defender'; readonly to: VertexId | null }
  | { readonly type: 'choose-progress-reward'; readonly track: ImprovementTrack }
  | { readonly type: 'give-commodity'; readonly commodity: Commodity | null }
  | { readonly type: 'give-cards'; readonly cards: HandCardCounts }
  | { readonly type: 'take-cards'; readonly cards: HandCardCounts }
  | { readonly type: 'take-progress-card'; readonly card: ProgressCardKind | null }
  | { readonly type: 'remove-defender'; readonly vertex: VertexId }
  | { readonly type: 'place-deserted-defender'; readonly vertex: VertexId };
