// @FollowsBlueprint core-decision
export function placeIdAfter(
  ids: readonly string[],
  placedId: string,
  precedingIds: readonly string[],
): string[] {
  const others = ids.filter((id) => id !== placedId);
  const index = others.map((id) => precedingIds.includes(id)).lastIndexOf(true) + 1;
  return [...others.slice(0, index), placedId, ...others.slice(index)];
}
