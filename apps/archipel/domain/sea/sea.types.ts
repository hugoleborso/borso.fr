import type { EdgeId, NumberToken, Resource, TerrainCounts, TileId } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';

export const BLOCKER_KINDS = ['blocker', 'pirate'] as const;
export type BlockerKind = (typeof BLOCKER_KINDS)[number];

// @FollowsBlueprint domain-types-module
export interface Ship {
  readonly edge: EdgeId;
  readonly seat: SeatIndex;
}

export interface IslandBonus {
  readonly seat: SeatIndex;
  readonly island: number;
}

export interface HiddenTilePool {
  readonly terrains: TerrainCounts;
  readonly numberTokens: readonly NumberToken[];
}

export interface SeaState {
  readonly ships: readonly Ship[];
  readonly pirate: TileId | null;
  readonly hiddenTiles: HiddenTilePool;
  readonly islandBonuses: readonly IslandBonus[];
}

export interface SeaDecision {
  readonly kind: 'choose-gold';
  readonly seat: SeatIndex;
  readonly count: number;
}

export type SeaAction =
  | { readonly type: 'place-ship'; readonly edge: EdgeId }
  | { readonly type: 'move-ship'; readonly from: EdgeId; readonly to: EdgeId }
  | {
      readonly type: 'choose-gold';
      readonly resources: Readonly<Partial<Record<Resource, number>>>;
    };
