// @FollowsBlueprint utils-pure-module
export function limitTypedCount(typed: string, maximum: number): string {
  return Number(typed) > maximum ? String(maximum) : typed;
}
