import { describe, expect, it } from 'vitest';
import { hashText, listInSeededOrder, placeAnswer } from './seeded-order.utils';

describe('hashText', () => {
  it.each([
    ['', 2_166_136_261],
    ['a', 3_826_002_220],
    ['foobar', 3_214_735_720],
  ])('gives the published FNV-1a hash of "%s"', (text, hash) => {
    expect(hashText(text)).toBe(hash);
  });
});

describe('listInSeededOrder', () => {
  it('sorts by the hash of each entry followed by the seed', () => {
    const letters = ['a', 'b', 'c', 'd', 'e'];
    const order = listInSeededOrder(letters, 'seed');
    const ranks = order.map((entry) => hashText(`${entry}seed`));
    expect(order.toSorted()).toEqual(letters);
    expect(ranks).toEqual(ranks.toSorted((left, right) => left - right));
    expect(listInSeededOrder(letters.toReversed(), 'seed')).toEqual(order);
  });
});

describe('placeAnswer', () => {
  it('puts the answer where the seed says, among wrong answers left in order', () => {
    const seeds = ['a', 'b', 'c', 'd'];
    const placed = seeds.map((seed) => placeAnswer('answer', ['x', 'y', 'z'], seed));
    expect(placed.map((answers) => answers.indexOf('answer'))).toEqual(
      seeds.map((seed) => hashText(seed) % 4),
    );
    expect(new Set(placed.map((answers) => answers.indexOf('answer'))).size).toBe(4);
    for (const answers of placed) {
      expect(answers.filter((answer) => answer !== 'answer')).toEqual(['x', 'y', 'z']);
    }
  });
});
