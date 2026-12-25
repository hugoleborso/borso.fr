export interface DragSpot {
  readonly clientX: number;
  readonly clientY: number;
}

export interface DragPress {
  readonly spot: DragSpot;
  readonly isDragging: boolean;
}

export interface DragStep {
  readonly press: DragPress | null;
  readonly movedBy: number;
}

const FARTHEST_TAP = 6;

// @FollowsBlueprint core-decision
export function followDrag(press: DragPress, spot: DragSpot): DragStep {
  const across = spot.clientX - press.spot.clientX;
  const down = spot.clientY - press.spot.clientY;
  if (press.isDragging) return { press: { spot, isDragging: true }, movedBy: across };
  if (Math.hypot(across, down) <= FARTHEST_TAP) return { press, movedBy: 0 };
  if (Math.abs(across) <= Math.abs(down)) return { press: null, movedBy: 0 };
  return { press: { spot, isDragging: true }, movedBy: across };
}
