const HASH_OFFSET_BASIS = 2_166_136_261;
const HASH_PRIME = 16_777_619;

export function hashText(text: string): number {
  let hash = HASH_OFFSET_BASIS;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), HASH_PRIME) >>> 0;
  }
  return hash;
}

// @FollowsBlueprint utils-seeded-generator
export function listInSeededOrder(entries: readonly string[], seed: string): string[] {
  return entries
    .map((entry) => ({ entry, rank: hashText(`${entry}${seed}`) }))
    .sort((left, right) => left.rank - right.rank)
    .map(({ entry }) => entry);
}

export function placeAnswer(
  answer: string,
  wrongAnswers: readonly string[],
  seed: string,
): string[] {
  const slot = hashText(seed) % (wrongAnswers.length + 1);
  return [...wrongAnswers.slice(0, slot), answer, ...wrongAnswers.slice(slot)];
}
