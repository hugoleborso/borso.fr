interface TextBox {
  readonly clientHeight: number;
  readonly scrollHeight: number;
}

const ROUNDING_PIXELS = 1;

// @FollowsBlueprint utils-pure-module
export function isTextTallerThanBox({ clientHeight, scrollHeight }: TextBox): boolean {
  return scrollHeight > clientHeight + ROUNDING_PIXELS;
}
