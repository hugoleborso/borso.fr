import { describe, expect, it } from 'vitest';
import { focusItemSchema, focusItemsSchema, isFocusOverloaded } from './focus.core';

describe('focusItemSchema', () => {
  it('trims the texts it accepts', () => {
    expect(focusItemSchema.parse({ title: ' Acme ', why: ' vite ' })).toEqual({
      title: 'Acme',
      why: 'vite',
    });
  });

  it.each([
    ['an empty title', { title: '  ' }],
    ['a title carrying bold markers', { title: 'a **b**' }],
    ['a separator the file format reserves', { title: 'a | b' }],
    ['a line break', { title: 'a', why: 'b\nc' }],
    ['a horizon that is not a date', { title: 'a', horizon: 'demain' }],
    ['a topic on two lines', { title: 'a', topic: 'b\nc' }],
    ['a text longer than a line should be', { title: 'a'.repeat(301) }],
  ])('refuses %s', (_label, candidate) => {
    expect(focusItemSchema.safeParse(candidate).success).toBe(false);
  });

  it('keeps the topic page an item names', () => {
    expect(
      focusItemSchema.parse({ title: 'Atlas', topic: ' second-brain/projets/revue-atlas ' }),
    ).toEqual({
      title: 'Atlas',
      topic: 'second-brain/projets/revue-atlas',
    });
  });

  it('accepts a text exactly as long as allowed', () => {
    expect(focusItemSchema.safeParse({ title: 'a'.repeat(300) }).success).toBe(true);
  });
});

describe('focusItemsSchema', () => {
  it('accepts eight items and refuses a ninth', () => {
    const acme = { title: 'a' };
    expect(focusItemsSchema.safeParse(Array.from({ length: 8 }, () => acme)).success).toBe(true);
    expect(focusItemsSchema.safeParse(Array.from({ length: 9 }, () => acme)).success).toBe(false);
  });
});

describe('isFocusOverloaded', () => {
  it('flags a focus past the three recommended items', () => {
    expect(isFocusOverloaded(3)).toBe(false);
    expect(isFocusOverloaded(4)).toBe(true);
  });
});
