export interface RateSlot {
  readonly lastCallAt: number;
  readonly nowMillis: number;
  readonly minimumIntervalMs: number;
}

// @FollowsBlueprint helper-module
export function computeRateWaitMs({ lastCallAt, nowMillis, minimumIntervalMs }: RateSlot): number {
  return Math.max(0, minimumIntervalMs - (nowMillis - lastCallAt));
}
