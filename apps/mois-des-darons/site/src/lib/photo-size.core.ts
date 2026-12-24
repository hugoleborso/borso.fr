export interface PhotoSize {
  readonly width: number;
  readonly height: number;
}

const LONGEST_SIDE_PIXELS = 1_600;

export class UnreadablePhotoError extends Error {
  override readonly name = 'UnreadablePhotoError';
}

// @FollowsBlueprint core-decision
export function selectPhotoSize({ width, height }: PhotoSize): PhotoSize {
  const scale = Math.min(1, LONGEST_SIDE_PIXELS / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
