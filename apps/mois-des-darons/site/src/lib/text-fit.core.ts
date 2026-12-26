const HALF = 0.5;

export interface SizeRange {
  readonly smallest: number;
  readonly largest: number;
}

// @FollowsBlueprint core-view-projection
export function selectLargestFit(
  { smallest, largest }: SizeRange,
  canHold: (size: number) => boolean,
): number {
  let fitting = smallest;
  let candidate = Math.floor(largest);
  while (fitting < candidate) {
    const middle = Math.ceil((fitting + candidate) * HALF);
    if (canHold(middle)) fitting = middle;
    else candidate = middle - 1;
  }
  return fitting;
}
