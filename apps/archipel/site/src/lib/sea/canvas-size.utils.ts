export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

// @FollowsBlueprint utils-pure-module
export function isSameSize(one: CanvasSize, other: CanvasSize): boolean {
  return one.width === other.width && one.height === other.height;
}
