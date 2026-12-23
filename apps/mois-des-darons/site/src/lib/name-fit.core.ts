const SMALLEST_SCALE = 0.6;

// @FollowsBlueprint core-view-projection
export function selectNameScale(room: number, nameWidth: number): number {
  if (nameWidth <= room) return 1;
  return Math.max(SMALLEST_SCALE, (room - 1) / nameWidth);
}
