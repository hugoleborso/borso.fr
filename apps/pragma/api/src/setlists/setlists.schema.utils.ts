// @FollowsBlueprint schema-refine-pure-helper
export function hasNoDuplicate(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

export function isEveryEntryNamed(batch: {
  readonly songIds: readonly string[];
  readonly entryIds?: readonly string[] | undefined;
}): boolean {
  return batch.entryIds === undefined || batch.entryIds.length === batch.songIds.length;
}
