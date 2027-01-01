import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  type BoundKind,
  listInnerSchemas,
  listTriedPairs,
  readBoundKind,
} from './schema-bounds-trials.core';

const hour = z.string().regex(/^\d{2}:\d{2}$/u);
const hourWithSeconds = z.string().regex(/^\d{2}:\d{2}:\d{2}$/u);
const oddHour = z.string().regex(/^\d{2}h\d{2}$/u);
const rare = z.number().refine((weight) => weight > 0 && weight % 7919 === 0);
const isNotNamed = false;
const isNamedAsBound = true;

function countValuesTried(schema: z.ZodType, kind: BoundKind): number {
  return Math.max(
    0,
    ...listTriedPairs(schema, schema, kind).map(({ low }) => new Set(low.map(readRank)).size),
  );
}

function readRank({ rank }: { readonly rank: number }): number {
  return rank;
}

describe('listInnerSchemas', () => {
  it('opens a schema written later, before anything has read it', () => {
    const instant = z.iso.datetime();
    expect(listInnerSchemas(z.lazy(() => instant))).toEqual([instant]);
  });
});

describe('readBoundKind', () => {
  it.each<[string, z.ZodType, BoundKind | undefined]>([
    ['a number', z.number(), 'number'],
    ['a nullable whole number', z.int().nullable(), 'number'],
    ['a number no usual value enters', rare, 'number'],
    ['a number read from a query', z.coerce.number(), 'number'],
    ['a large number read from a query', z.coerce.bigint(), 'number'],
    ['digits turned into a number', z.string().regex(/^\d+$/u).transform(Number), 'number'],
    [
      'a value a function checks',
      z.custom<number>((value) => value === 3 || value === 4),
      'number',
    ],
    ['one score of a list', z.union([z.literal(150), z.literal(300)]).nullable(), 'number'],
    ['an instant', z.iso.datetime(), 'date'],
    ['a day', z.iso.date().nullish(), 'date'],
    ['an instant no usual value enters', z.iso.datetime().refine(() => false), 'date'],
    ['a Date object', z.date().optional(), 'date'],
    ['a Date object no usual value enters', z.date().refine(() => false), 'date'],
    ['a date read from a query', z.coerce.date(), 'date'],
    ['a day a pattern checks', z.string().regex(/^\d{4}-\d{2}-\d{2}$/u), 'date'],
    ['a time', z.iso.time(), 'time'],
    ['a time no usual value enters', z.iso.time().refine(() => false), 'time'],
    ['a time a pattern checks', hour, 'time'],
    ['a time with seconds a pattern checks', hourWithSeconds, 'time'],
    [
      'an optional instant no usual value enters',
      z.iso
        .datetime()
        .refine(() => false)
        .optional(),
      'date',
    ],
    ['a day of the fifties a pattern checks', z.string().regex(/^205\d-\d{2}-\d{2}$/u), 'date'],
    ['digits turned into a large number', z.string().regex(/^\d+$/u).transform(BigInt), 'number'],
    ['a text with dated examples', z.string().meta({ examples: ['2026-06-15'] }), 'date'],
    [
      'such a text once optional',
      z
        .string()
        .meta({ examples: ['2026', '2027'] })
        .nullish(),
      'date',
    ],
    ['a text with other examples', z.string().meta({ examples: ['2026-06', 'Lyon'] }), undefined],
    ['a text with no example', z.string().meta({ examples: [] }), undefined],
    ['a list of dates', z.array(z.date()), undefined],
    ['a text', z.string(), undefined],
    ['an odd time', oddHour, undefined],
    ['a slug', z.string().regex(/^[a-z\d-]+$/u), undefined],
    ['a phone number', z.string().regex(/^\d{10}$|^\d{4}-\d{2}-\d{2}$/u), undefined],
    ['a flag', z.boolean(), undefined],
    ['anything', z.unknown(), undefined],
  ])('reads %s', (_name, schema, kind) => {
    expect(readBoundKind(schema, isNotNamed)).toBe(kind);
  });

  it.each<[string, z.ZodType, BoundKind | undefined]>([
    ['a text', z.string().nullable(), 'date'],
    ['a text or a number', z.union([z.string(), z.literal(3)]), 'date'],
    ['an odd time', oddHour, 'date'],
    ['one word of a list', z.enum(['morning', 'evening']), undefined],
    ['one word', z.literal('morning'), undefined],
    ['an identifier', z.uuid(), undefined],
    ['a flag', z.boolean(), undefined],
  ])('reads %s its name says is a bound', (_name, schema, kind) => {
    expect(readBoundKind(schema, isNamedAsBound)).toBe(kind);
  });
});

describe('listTriedPairs', () => {
  it.each<[string, z.ZodType, BoundKind]>([
    ['players from 2 to 8', z.int().min(2).max(8), 'number'],
    ['a year from 2090', z.int().min(2090).max(2099), 'number'],
    ['a year up to 1905', z.int().min(1901).max(1905), 'number'],
    ['a share between two open limits', z.number().gt(0.2).lt(0.3), 'number'],
    ['a number over a high limit', z.int().min(200_000), 'number'],
    ['a number under a low limit', z.number().max(-200_000), 'number'],
    ['large steps over a high limit', z.number().min(200_000).multipleOf(7919), 'number'],
    [
      'large steps between two limits',
      z.number().min(200_000).max(214_000).multipleOf(7919),
      'number',
    ],
    ['a price by steps', z.number().min(7).max(9).multipleOf(0.25), 'number'],
    ['one score of a list', z.union([z.literal(150), z.literal(300)]), 'number'],
    ['one score of a literal list', z.literal([150, 300]), 'number'],
    ['digits from a query', z.string().regex(/^\d+$/u).transform(Number), 'number'],
    ['a future instant', z.iso.datetime().refine((at) => at > '2099'), 'date'],
    ['a past day', z.iso.date().refine((day) => day < '1995'), 'date'],
    [
      'a recent Date object',
      z.date().min(new Date('2026-01-01')).max(new Date('2027-01-01')),
      'date',
    ],
    ['a time', z.iso.time(), 'time'],
    ['a time a pattern checks', hour, 'time'],
  ])('finds two values inside %s', (_name, schema, kind) => {
    expect(countValuesTried(schema, kind)).toBeGreaterThan(1);
  });

  it('keeps nothing when no value enters', () => {
    expect(listTriedPairs(rare, rare, 'number')).toEqual([]);
    expect(listTriedPairs(z.number(), rare, 'number')).toEqual([]);
    expect(listTriedPairs(rare, z.number(), 'number')).toEqual([]);
    expect(listTriedPairs(oddHour, oddHour, 'date')).toEqual([]);
  });

  it('keeps nothing when a single value enters, unless the schema is that value', () => {
    const only = z.number().refine((value) => value === 11);
    expect(listTriedPairs(only, only, 'number')).toEqual([]);
    const literal = z.literal(11).nullable();
    expect(countValuesTried(literal, 'number')).toBe(1);
    const literalOrText = z.union([z.literal(11), oddHour]);
    expect(listTriedPairs(literalOrText, literalOrText, 'number')).toEqual([]);
    const noon = z.literal('noon');
    expect(listTriedPairs(noon, noon, 'number')).toEqual([]);
  });

  it('ranks a time by the hour it says, whatever its day', () => {
    const [pair] = listTriedPairs(hour, hour, 'time');
    expect(new Set(pair?.low.map(readRank)).size).toBe(
      new Set(pair?.low.map(({ value }) => value)).size,
    );
  });

  it('ranks the examples in the order they are written', () => {
    const dated = oddHour.meta({ examples: ['08h00', 'late', '20h30'] });
    const trials = [
      { rank: 0, value: '08h00' },
      { rank: 1, value: '20h30' },
    ];
    expect(listTriedPairs(dated, dated, 'date')).toEqual([
      { low: trials, high: trials },
      { low: trials, high: trials },
    ]);
  });

  it('tries the examples alone when nothing says what the bounds are', () => {
    const named = z.string().meta({ examples: ['low', 'high'] });
    const trials = [
      { rank: 0, value: 'low' },
      { rank: 1, value: 'high' },
    ];
    expect(listTriedPairs(named, named, 'unknown')).toEqual([
      { low: trials, high: trials },
      { low: trials, high: trials },
    ]);
  });

  it('ranks two bounds of one day as equal once one of them is a day', () => {
    const [pair] = listTriedPairs(z.iso.datetime(), z.iso.date(), 'date');
    const ranksOfOneDay = pair!.low.slice(0, 2).map(readRank);
    expect(new Set([...ranksOfOneDay, pair!.high[0]!.rank]).size).toBe(1);
  });
});
