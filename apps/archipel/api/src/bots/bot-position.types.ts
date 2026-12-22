import type { Board, HandCardCounts, TileId } from '@domain/board/board.types';
import type { Defender } from '@domain/cities/cities.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { Building, DevelopmentCardCounts, Road, Supply } from '@domain/game-state.types';

// @FollowsBlueprint domain-types-module
export interface BotPosition {
  readonly seat: SeatIndex;
  readonly board: Board;
  readonly buildings: readonly Building[];
  readonly roads: readonly Road[];
  readonly defended: readonly Defender[];
  readonly blocker: TileId;
  readonly hand: HandCardCounts;
  readonly developmentCards: DevelopmentCardCounts;
  readonly playedKnights: number;
  readonly supply: Supply;
  readonly victoryPoints: number;
  readonly handLimit: number;
  readonly developmentDeck: number;
  readonly opponentCount: number;
  readonly bonus: number;
}
