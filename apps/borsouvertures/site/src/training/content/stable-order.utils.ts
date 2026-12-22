const HASH_FACTOR = 31;
const HASH_MODULUS = 1_000_003;

function hashText(text: string): number {
  const hash = Array.from(text).reduce(
    (previous, character) =>
      (previous * HASH_FACTOR + Number(character.codePointAt(0))) % HASH_MODULUS,
    0,
  );
  return (hash * hash) % HASH_MODULUS;
}

// @FollowsBlueprint utils-pure-module
export function sortByStableOrder<Item extends { id: string }>(
  items: readonly Item[],
  orderKey: string,
): Item[] {
  return items.toSorted(
    (left, right) => hashText(orderKey + left.id) - hashText(orderKey + right.id),
  );
}
