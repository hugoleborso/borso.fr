// @FollowsBlueprint schema-refine-pure-helper
export function hasAnyField(update: object): boolean {
  return Object.values(update).some((value) => value !== undefined);
}
