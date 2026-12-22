// @FollowsBlueprint utils-pure-module
export function groupByKnownKey<Item>(
  items: readonly Item[],
  readKey: (item: Item) => string | undefined,
): ReadonlyMap<string, Item[]> {
  const itemsByKey = new Map<string, Item[]>();
  for (const item of items) {
    const key = readKey(item);
    if (key !== undefined) itemsByKey.set(key, [...(itemsByKey.get(key) ?? []), item]);
  }
  return itemsByKey;
}
