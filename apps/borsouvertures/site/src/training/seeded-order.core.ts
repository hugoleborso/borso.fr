import type { TrainingCard, TrainingStep } from './training-card.types';

const HASH_START = 0x81_1c_9d_c5;
const HASH_PRIME = 0x01_00_01_93;
const FIRST_MIX = 0x85_eb_ca_6b;
const SECOND_MIX = 0xc2_b2_ae_35;
const FIRST_SHIFT = 16;
const SECOND_SHIFT = 13;

export function hashText(text: string): number {
  let hash = HASH_START;
  for (const character of text) {
    hash = Math.imul(hash ^ Number(character.codePointAt(0)), HASH_PRIME);
  }
  hash = Math.imul(hash ^ (hash >>> FIRST_SHIFT), FIRST_MIX);
  hash = Math.imul(hash ^ (hash >>> SECOND_SHIFT), SECOND_MIX);
  return (hash ^ (hash >>> FIRST_SHIFT)) >>> 0;
}

// @FollowsBlueprint domain-shared-selection
export function orderBySeed<Item>(
  items: readonly Item[],
  readId: (item: Item) => string,
  seed: string,
): Item[] {
  return items
    .map((item) => ({ item, rank: hashText(`${seed}:${readId(item)}`) }))
    .toSorted((left, right) => left.rank - right.rank)
    .map((ranked) => ranked.item);
}

function shuffleStepChoices<Step extends TrainingStep>(step: Step, seed: string): Step {
  if (step.kind !== 'choice') return step;
  return { ...step, choices: orderBySeed(step.choices, (choice) => choice.id, seed) };
}

export function shuffleCardChoices(card: TrainingCard, seed: string): TrainingCard {
  const [firstStep, ...laterSteps] = card.steps;
  return {
    ...card,
    steps: [
      shuffleStepChoices(firstStep, `${seed}:0`),
      ...laterSteps.map((step, index) => shuffleStepChoices(step, `${seed}:${index + 1}`)),
    ],
  };
}
