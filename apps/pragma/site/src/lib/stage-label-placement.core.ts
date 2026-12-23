export interface LabelBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface LabelCandidate {
  readonly isPinned: boolean;
  readonly isInFront: boolean;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const HALF = 0.5;
const LABEL_LIFT = 9;
const LABEL_GAP = 3;

function isBoxOver(left: LabelBox, right: LabelBox): boolean {
  return (
    left.left < right.right + LABEL_GAP &&
    left.right > right.left - LABEL_GAP &&
    left.top < right.bottom + LABEL_GAP &&
    left.bottom > right.top - LABEL_GAP
  );
}

function isBoxWithin(box: LabelBox, frame: LabelBox): boolean {
  return (
    box.left >= frame.left &&
    box.right <= frame.right &&
    box.top >= frame.top &&
    box.bottom <= frame.bottom
  );
}

function isClearOf(box: LabelBox, others: readonly LabelBox[]): boolean {
  return !others.some((other) => isBoxOver(box, other));
}

export interface FrameSize {
  readonly width: number;
  readonly height: number;
}

const FRAME_MARGIN = { side: 2, end: 6 } as const;
const CONTROL_GAP = 4;

export function selectLabelFrame({ width, height }: FrameSize, insets: LabelBox): LabelBox {
  return {
    left: insets.left + FRAME_MARGIN.side,
    top: insets.top + FRAME_MARGIN.end,
    right: width - insets.right - FRAME_MARGIN.side,
    bottom: height - insets.bottom - FRAME_MARGIN.end,
  };
}

function keepBetween(value: number, lowest: number, highest: number): number {
  return Math.max(lowest, Math.min(value, highest));
}

function placePinnedLabel(
  box: LabelBox,
  frame: LabelBox,
  controls: readonly LabelBox[],
): LabelBox | null {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const left = keepBetween(box.left, frame.left, frame.right - width);
  const top = keepBetween(box.top, frame.top, frame.bottom - height);
  const placeAt = (placedTop: number): LabelBox => ({
    left,
    top: placedTop,
    right: left + width,
    bottom: placedTop + height,
  });
  const besideControls = controls
    .flatMap((control) => [control.top - CONTROL_GAP - height, control.bottom + CONTROL_GAP])
    .toSorted((one, other) => Math.abs(one - top) - Math.abs(other - top));
  const places = [top, ...besideControls].map(placeAt);
  return places.find((place) => isBoxWithin(place, frame) && isClearOf(place, controls)) ?? null;
}

const CENTRE_OF_SIGHT = { x: 0, y: 0, z: Number.POSITIVE_INFINITY };

export function toFramePoint(
  projected: typeof CENTRE_OF_SIGHT | null,
  { width, height }: FrameSize,
): Pick<LabelCandidate, 'isInFront' | 'x' | 'y'> {
  const { x: across, y: upwards, z: depth } = projected ?? CENTRE_OF_SIGHT;
  return {
    isInFront: depth <= 1,
    x: (1 + across) * HALF * width,
    y: (1 - upwards) * HALF * height,
  };
}

// @FollowsBlueprint core-view-projection
export function placeLabels(
  candidates: readonly LabelCandidate[],
  frame: LabelBox,
  controls: readonly LabelBox[],
): readonly (LabelBox | null)[] {
  const taken = [...controls];
  return candidates.map((candidate) => {
    const box = {
      left: candidate.x - candidate.width * HALF,
      top: candidate.y - candidate.height - LABEL_LIFT,
      right: candidate.x + candidate.width * HALF,
      bottom: candidate.y - LABEL_LIFT,
    };
    const isFree = isBoxWithin(box, frame) && isClearOf(box, taken);
    if (!candidate.isInFront || (!isFree && !candidate.isPinned)) return null;
    const placed = candidate.isPinned ? placePinnedLabel(box, frame, controls) : box;
    if (placed !== null) taken.push(placed);
    return placed;
  });
}
