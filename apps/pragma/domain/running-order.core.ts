// @FollowsBlueprint core-decision
export function placeIdAfter(
  ids: readonly string[],
  placedId: string,
  precedingIds: readonly string[],
): string[] {
  const others = ids.filter((id) => id !== placedId);
  const index = others.findLastIndex((id) => precedingIds.includes(id)) + 1;
  return others.toSpliced(index, 0, placedId);
}
