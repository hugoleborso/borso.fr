import { type HandCardCounts, RESOURCES, type Resource } from '@domain/board/board.types';

export interface PriceCardState {
  readonly card: Resource;
  readonly isHeld: boolean;
}

// @FollowsBlueprint core-projection
export function projectPrice(cost: HandCardCounts, hand: HandCardCounts): PriceCardState[] {
  return RESOURCES.flatMap((card) =>
    Array.from({ length: cost[card] ?? 0 }, (_, index) => ({
      card,
      isHeld: index < (hand[card] ?? 0),
    })),
  );
}
