export const LIVE_CONNECTION_EVENT = 'live-connection-opened';

export type NamedKey = readonly [unknown, ...(readonly unknown[])];

export interface PageUse {
  readonly hasBeenDisplayed: boolean;
  readonly readerCount: number;
}

// @FollowsBlueprint core-decision
export function isConnectionUsed({ hasBeenDisplayed, readerCount }: PageUse): boolean {
  return hasBeenDisplayed && readerCount > 0;
}
