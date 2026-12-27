export interface Drop<TShown> {
  readonly from: TShown;
  readonly shown: TShown;
}

// @FollowsBlueprint utils-pure-module
export function selectShown<TShown>(
  drop: Drop<TShown> | null,
  given: TShown,
  isSame: (left: TShown, right: TShown) => boolean,
): TShown {
  return drop !== null && isSame(drop.from, given) ? drop.shown : given;
}
