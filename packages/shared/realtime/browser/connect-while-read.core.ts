export interface PageUse {
  readonly hasBeenDisplayed: boolean;
  readonly readerCount: number;
}

// @FollowsBlueprint core-decision
export function isConnectionUsed({ hasBeenDisplayed, readerCount }: PageUse): boolean {
  return hasBeenDisplayed && readerCount > 0;
}
