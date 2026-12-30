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

interface MeasuredText {
  readonly scrollWidth: number;
  readonly offsetHeight: number;
}

interface MeasuredBox {
  readonly clientWidth: number;
  readonly clientHeight: number;
}

export interface TextFit {
  readonly isHeld: boolean;
  readonly isOverfull: boolean;
}

export function describeTextFit(text: MeasuredText, box: MeasuredBox): TextFit {
  const isOverfull = text.offsetHeight > box.clientHeight;
  return { isHeld: text.scrollWidth <= box.clientWidth && !isOverfull, isOverfull };
}
