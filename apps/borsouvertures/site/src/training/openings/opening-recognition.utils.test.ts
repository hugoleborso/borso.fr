import { describe, expect, it } from 'vitest';
import { readShippedOpenings } from '@/openings-lookup/openings.test-utils';
import { OPENING_RECOGNITIONS } from './opening-recognition.utils';

describe('OPENING_RECOGNITIONS', () => {
  const recognitions = OPENING_RECOGNITIONS;

  it('names forty different lines of the shipped book', () => {
    const lineNames = new Set(
      readShippedOpenings().flatMap(({ variations }) =>
        variations.flatMap(({ lines }) => lines.map(({ name }) => name)),
      ),
    );
    const names = recognitions.map(({ lineName }) => lineName);
    expect(new Set(names).size).toBe(40);
    expect(names.filter((name) => !lineNames.has(name))).toEqual([]);
  });

  it('writes one different sentence per line in each language', () => {
    expect(new Set(recognitions.map(({ text }) => text.en)).size).toBe(40);
    expect(new Set(recognitions.map(({ text }) => text.fr)).size).toBe(40);
    expect(recognitions.filter(({ text }) => text.en === text.fr)).toEqual([]);
  });
});
