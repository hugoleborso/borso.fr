import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { describeRefusal, listRefusals } from './refusal-text.core';

function readRefusal(schema: z.ZodType, value: unknown): unknown {
  return schema.safeParse(value).error?.issues[0];
}

// @FollowsBlueprint test-pure-unit
describe('describeRefusal', () => {
  it.each([
    ['a text too long', z.string().max(32), 'x'.repeat(36), '32 caractères au plus'],
    ['a text left empty', z.string().min(1), '', 'À remplir'],
    ['a text too short', z.string().min(4), 'abc', '4 caractères au moins'],
    ['a number too high', z.number().max(120), 121, '120 au plus'],
    ['a number too low', z.number().min(1), 0, '1 au moins'],
    ['a list left empty', z.array(z.string()).min(1), [], 'À remplir'],
    ['a wrong format', z.string().regex(/^\d*$/u), '300 p', 'À corriger'],
  ])('says %s in French', (_why, schema, value, text) => {
    expect(describeRefusal(readRefusal(schema, value), 'fr')).toBe(text);
  });

  it.each([
    [z.string().max(32), 'x'.repeat(36), 'At most 32 characters'],
    [z.string().min(1), '', 'Fill this in'],
    [z.string().min(4), 'abc', 'At least 4 characters'],
    [z.number().max(100_000), 100_001, 'At most 100,000'],
    [z.number().min(1), 0, 'At least 1'],
    [z.string().regex(/^\d*$/u), '300 p', 'Correct this'],
  ])('says it in English, case %#', (schema, value, text) => {
    expect(describeRefusal(readRefusal(schema, value), 'en')).toBe(text);
  });

  it('keeps the sentence a form wrote itself', () => {
    expect(describeRefusal('Il faut un blaze.', 'fr')).toBe('Il faut un blaze.');
  });
});

describe('listRefusals', () => {
  it('lists each refused field once, with its first reason', () => {
    const fieldMeta = {
      name: { errors: [] },
      phone: { errors: ['Too long', 'Wrong'] },
      gone: undefined,
      city: { errors: ['Missing'] },
    };
    expect(listRefusals({ fieldMeta, errors: [] }, 'en')).toEqual([
      { fieldName: 'phone', text: 'Too long' },
      { fieldName: 'city', text: 'Missing' },
    ]);
  });

  it('answers for the whole form when no field carries the refusal', () => {
    expect(listRefusals({ fieldMeta: {}, errors: ['Two bars share a name'] }, 'en')).toEqual([
      { fieldName: 'the form', text: 'Two bars share a name' },
    ]);
  });
});
