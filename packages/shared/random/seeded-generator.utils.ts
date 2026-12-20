const MULBERRY32_INCREMENT = 0x6d2b79f5;
const MULBERRY32_FIRST_XOR_SHIFT = 15;
const MULBERRY32_SECOND_XOR_SHIFT = 7;
const MULBERRY32_FINAL_XOR_SHIFT = 14;
const MULBERRY32_ODD_MULTIPLIER = 61;
const UNSIGNED_32_BIT_RANGE = 4_294_967_296;
const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export type RandomDraw = () => number;

/**
 * @Blueprint utils-seeded-generator
 * @BlueprintName Seeded Generator Utility
 * @BlueprintUsage Use for generative code, so that a module which draws random numbers still lives inside the purity gate.
 * @BlueprintDescription Turns a seed into a draw function that every generator in the module then takes as an argument, so the randomness arrives as a parameter and `Math.random` is never called here. The same seed always produces the same sequence and therefore the same picture, which is what lets the sibling test assert on exact output and what makes a composition shareable as a URL.
 */
export function mulberry32(seed: number): RandomDraw {
  let state = seed >>> 0;
  return () => {
    state = (state + MULBERRY32_INCREMENT) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> MULBERRY32_FIRST_XOR_SHIFT), mixed | 1);
    mixed ^=
      mixed +
      Math.imul(mixed ^ (mixed >>> MULBERRY32_SECOND_XOR_SHIFT), mixed | MULBERRY32_ODD_MULTIPLIER);
    return ((mixed ^ (mixed >>> MULBERRY32_FINAL_XOR_SHIFT)) >>> 0) / UNSIGNED_32_BIT_RANGE;
  };
}

export function seedFromText(text: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
  }
  return hash >>> 0;
}

export function shuffleWithDraw<TItem>(items: readonly TItem[], draw: RandomDraw): TItem[] {
  const remaining = [...items];
  const shuffled: TItem[] = [];
  while (remaining.length > 0) {
    shuffled.push(...remaining.splice(Math.floor(draw() * remaining.length), 1));
  }
  return shuffled;
}
