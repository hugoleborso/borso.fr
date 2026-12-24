export interface ContentBox {
  readonly clientWidth: number;
  readonly scrollWidth: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
}

const ROUNDING_PX = 1;

// @FollowsBlueprint utils-pure-module
export function isCutSideways(box: ContentBox): boolean {
  return box.scrollWidth > box.clientWidth + ROUNDING_PX;
}

export function isCutBelow(box: ContentBox): boolean {
  return box.scrollHeight > box.clientHeight + ROUNDING_PX;
}
