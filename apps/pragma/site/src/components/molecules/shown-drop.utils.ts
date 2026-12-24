export interface Drop<TShown> {
  readonly from: TShown;
  readonly shown: TShown;
}

export function isSameOrder(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

// @FollowsBlueprint utils-pure-module
export function selectShown<TShown>(
  drop: Drop<TShown> | null,
  given: TShown,
  isSame: (left: TShown, right: TShown) => boolean,
): TShown {
  return drop !== null && isSame(drop.from, given) ? drop.shown : given;
}
