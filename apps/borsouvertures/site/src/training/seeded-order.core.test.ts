import { describe, expect, it } from 'vitest';
import { hashText, orderBySeed, shuffleCardChoices } from './seeded-order.core';
import { buildChoiceStep, buildMovesStep, buildTrainingCard } from './training-machine.test-utils';

const LETTERS = ['a', 'b', 'c', 'd'];

function readLetter(letter: string): string {
  return letter;
}

// @FollowsBlueprint test-pure-unit
describe('hashText', () => {
  it('gives the same unsigned number for the same text', () => {
    expect([hashText(''), hashText('a'), hashText('seed:attack'), hashText('é')]).toEqual([
      2872998923, 444641715, 2552820678, 3136788073,
    ]);
  });
});

describe('orderBySeed', () => {
  it('keeps every item, whatever the order it receives them in', () => {
    const order = orderBySeed(LETTERS, readLetter, 'one');
    expect(order.toSorted()).toEqual(LETTERS);
    expect(orderBySeed(LETTERS.toReversed(), readLetter, 'one')).toEqual(order);
  });

  it('puts each item first about as often as the others', () => {
    const firstLetters = Array.from(
      { length: 400 },
      (_, index) => orderBySeed(LETTERS, readLetter, `seed-${String(index)}`)[0],
    );
    for (const letter of LETTERS) {
      const share = firstLetters.filter((first) => first === letter).length;
      expect(share).toBeGreaterThan(70);
      expect(share).toBeLessThan(130);
    }
  });
});

describe('shuffleCardChoices', () => {
  it('orders the choices of each step by its own seed and leaves the moves alone', () => {
    const choices = LETTERS.map((id) => ({ id, label: buildChoiceStep().prompt }));
    const step = buildChoiceStep({ choices });
    const card = buildTrainingCard('one', { steps: [step, buildMovesStep(), step, step] });
    const [first, moves, second, third] = shuffleCardChoices(card, 'seed').steps;
    const readIds = (candidate: typeof first | undefined) =>
      candidate?.kind === 'choice' ? candidate.choices.map((choice) => choice.id) : [];
    expect(readIds(first)).toEqual(orderBySeed(LETTERS, readLetter, 'seed:0'));
    expect(moves).toEqual(buildMovesStep());
    expect(readIds(second)).toEqual(orderBySeed(LETTERS, readLetter, 'seed:2'));
    expect(readIds(third)).toEqual(orderBySeed(LETTERS, readLetter, 'seed:3'));
    expect(shuffleCardChoices(card, 'seed')).toMatchObject({ cardId: 'tactic:one' });
  });
});
