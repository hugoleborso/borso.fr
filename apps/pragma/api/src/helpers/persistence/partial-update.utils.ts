// @FollowsBlueprint schema-refine-pure-helper
export function hasAnyField(update: object): boolean {
  return Object.entries(update).some(([field, value]) => field !== 'seen' && value !== undefined);
}
