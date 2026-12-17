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

export interface FrameSize {
  readonly width: number;
  readonly height: number;
}

const FRAME_MARGIN = { side: 2, layerButtons: 56, viewButtons: 58 } as const;

export function selectLabelFrame({ width, height }: FrameSize): LabelBox {
  return {
    left: FRAME_MARGIN.side,
    top: FRAME_MARGIN.layerButtons,
    right: width - FRAME_MARGIN.side,
    bottom: height - FRAME_MARGIN.viewButtons,
  };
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

function lowerIntoFrame(box: LabelBox, frame: LabelBox): LabelBox {
  const drop = Math.max(0, frame.top - box.top);
  return { ...box, top: box.top + drop, bottom: box.bottom + drop };
}

// @FollowsBlueprint core-view-projection
export function placeLabels(
  candidates: readonly LabelCandidate[],
  frame: LabelBox,
): readonly (LabelBox | null)[] {
  const taken = new Set<LabelBox>();
  return candidates.map((candidate) => {
    const box = {
      left: candidate.x - candidate.width * HALF,
      top: candidate.y - candidate.height - LABEL_LIFT,
      right: candidate.x + candidate.width * HALF,
      bottom: candidate.y - LABEL_LIFT,
    };
    const isFree = isBoxWithin(box, frame) && ![...taken].some((other) => isBoxOver(box, other));
    if (!candidate.isInFront || (!isFree && !candidate.isPinned)) return null;
    const placed = candidate.isPinned ? lowerIntoFrame(box, frame) : box;
    taken.add(placed);
    return placed;
  });
}
