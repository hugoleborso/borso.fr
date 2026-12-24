const SMALLEST_SCALE = 0.6;
const SMALLEST_READABLE_PIXELS = 11;

interface DrawnName {
  readonly room: number;
  readonly nameWidth: number;
  readonly fontPixels: number;
}

// @FollowsBlueprint core-view-projection
export function selectNamePixels({ room, nameWidth, fontPixels }: DrawnName): number {
  if (nameWidth <= room) return fontPixels;
  const scale = Math.max(SMALLEST_SCALE, (room - 1) / nameWidth);
  return Math.max(SMALLEST_READABLE_PIXELS, fontPixels * scale);
}
