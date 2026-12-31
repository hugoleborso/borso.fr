import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { listUnorderedBounds, listUnorderedExports } from './schema-bounds.core';

const instant = z.iso.datetime({ offset: true });
const slug = z.string().regex(/^[\d-]+$|^[a-z][a-z\d-]*$/u);
const visit = z.object({ booked: z.iso.date(), paid: z.iso.date() });
const guests = z.object({ minGuests: z.number(), maxGuests: z.number() });
const schedule = z.object({ startsAt: instant, endsAt: instant });
const isOrdered = ({ startsAt, endsAt }: { startsAt: string; endsAt: string }) => startsAt < endsAt;
const inverted = [{ path: 'input', low: 'startsAt', high: 'endsAt', isTried: true }];

function listNames(schema: z.ZodType): readonly string[] {
  return listUnorderedBounds(schema, 'input').map(({ low, high }) => `${low} ${high}`);
}

describe('listUnorderedBounds', () => {
  it('names two dates no rule orders, the line of 12 May', () => {
    expect(listUnorderedBounds(schedule, 'input')).toEqual(inverted);
  });

  it.each([
    ['its own rule', schedule.refine(isOrdered)],
    ['a rule under a brand', schedule.refine(isOrdered).brand<'Ordered'>()],
    ['a rule over a transform', schedule.transform((kept) => kept).refine(isOrdered)],
    ['one of several rules', schedule.refine(() => true).refine(isOrdered)],
    [
      'a rule beside one that reads another field',
      schedule
        .extend({ ids: z.array(z.string()) })
        .refine(({ ids }) => ids.length > 0)
        .refine(isOrdered),
    ],
    ['a rule on dates whose names say no order', visit.refine((kept) => kept.booked < kept.paid)],
    ['a rule on dates listed the later first', visit.refine((kept) => kept.booked > kept.paid)],
    ['a rule on two numbers', guests.refine((kept) => kept.minGuests <= kept.maxGuests)],
    [
      'a longest span',
      schedule.refine((kept) => {
        const span = Date.parse(kept.endsAt) - Date.parse(kept.startsAt);
        return span > 0 && span <= 3_600_000;
      }),
    ],
  ])('accepts a schema whose order is held by %s', (_name, schema) => {
    expect(listNames(schema)).toEqual([]);
  });

  it.each([
    ['another rule', schedule.refine(() => true)],
    ['a rule that refuses everything', schedule.refine(() => false)],
    ['a rule that asks for one of them', schedule.refine((kept) => 'startsAt' in kept)],
    ['a rule written backwards', schedule.refine((kept) => !isOrdered(kept))],
    ['a brand alone', schedule.brand<'Ordered'>()],
    [
      'a rule that orders the dates before 2050 only',
      schedule.refine((kept) => isOrdered(kept) || kept.startsAt > '2050'),
    ],
  ])('names the two dates left without order by %s', (_name, schema) => {
    expect(listNames(schema)).toEqual(['startsAt endsAt']);
  });

  it.each([
    ['calendar days', { arrival: z.iso.date(), departure: z.iso.date() }, 'arrival departure'],
    ['Date objects', { opensAt: z.date(), closesAt: z.date() }, 'opensAt closesAt'],
    ['free texts named as dates', { since: z.string(), until: z.string() }, 'since until'],
    [
      'numbers named as bounds',
      { maxGuests: z.number(), minGuests: z.number() },
      'minGuests maxGuests',
    ],
    [
      'optional numbers',
      { startSeconds: z.int().optional(), endSeconds: z.int().optional() },
      'startSeconds endSeconds',
    ],
    [
      'numbers whose names differ by one word',
      { shortestLoopKm: z.number(), longestLoopKm: z.number() },
      'shortestLoopKm longestLoopKm',
    ],
    [
      'a number beside its limit',
      { playerCount: z.number(), maxCount: z.number() },
      'playerCount maxCount',
    ],
    ['free texts named as opposites', { start: z.string(), end: z.string() }, 'start end'],
    [
      'a date inside a field and one beside it',
      { window: z.object({ startsAt: instant }).nullable().default(null), endsAt: instant },
      'window.startsAt endsAt',
    ],
  ])('reads %s', (_name, shape, expected) => {
    expect(listNames(z.object(shape))).toEqual([expected]);
  });

  it.each([
    ['slugs', { editionSlug: slug, runnerSlug: slug }],
    ['a date after a text', { name: z.string(), startsAt: instant }],
    ['two numbers that share no word', { firstBid: z.number(), lastTrick: z.number() }],
    ['two numbers of one word each', { points: z.number(), rounds: z.number() }],
    ['a number named after another', { price: z.number(), priceCents: z.number() }],
    [
      'two texts named as opposites among other words',
      { keyStart: z.string(), keyEnd: z.string() },
    ],
    ['the row its author saw', { startsAt: instant, seen: z.object({ startsAt: instant }) }],
    ['bounds their own limits keep apart', { minSeats: z.int().max(4), maxSeats: z.int().min(5) }],
    ['one date and one number', { startsAt: instant, end: z.number() }],
    ['a bound beside a text', { minimum: z.number(), maximum: z.string() }],
    ['one date', { startsAt: instant }],
  ])('leaves %s alone', (_name, shape) => {
    expect(listNames(z.object(shape))).toEqual([]);
  });

  it.each([
    ['a list', z.array(schedule), 'input'],
    ['a field', z.object({ slot: schedule.optional() }), 'input.slot'],
    ['a record', z.record(z.string(), schedule), 'input'],
    ['a lazy schema', z.lazy(() => schedule), 'input'],
    ['a variant', z.union([z.string(), schedule.extend({ op: z.literal('add') })]), 'input(add)'],
    ['a tuple', z.tuple([schedule, z.string()]), 'input'],
  ])('finds the two dates inside %s', (_name, schema, path) => {
    expect(listUnorderedBounds(schema, 'input')).toEqual([{ ...inverted[0], path }]);
  });

  it('stops at a schema that holds itself', () => {
    const tree: z.ZodType = z.lazy(() => z.object({ ...schedule.shape, children: z.array(tree) }));
    expect(listNames(tree)).toEqual(['startsAt endsAt']);
  });

  it('names the two bounds of a tuple, dates or numbers, until a rule orders them', () => {
    const range = z.tuple([z.number(), z.number()]);
    expect(listNames(range)).toEqual(['0 1']);
    expect(listNames(range.refine(([low, high]) => low <= high))).toEqual([]);
    expect(listNames(z.tuple([instant, z.string(), instant]))).toEqual(['0 2']);
  });

  it('accepts a rule that orders a date inside a field and one beside it', () => {
    const booking = z.object({ window: z.object({ startsAt: instant }), endsAt: instant });
    expect(listNames(booking.refine((kept) => kept.window.startsAt < kept.endsAt))).toEqual([]);
  });

  it('names two bounds none of its values enter, with or without a rule', () => {
    const rare = z.number().refine((weight) => weight > 0 && weight % 7919 === 0);
    const weights = z.object({ minWeight: rare, maxWeight: rare });
    const untried = [{ path: 'input', low: 'minWeight', high: 'maxWeight', isTried: false }];
    expect(listUnorderedBounds(weights, 'input')).toEqual(untried);
    expect(
      listUnorderedBounds(
        weights.refine((kept) => kept.minWeight <= kept.maxWeight),
        'input',
      ),
    ).toEqual(untried);
  });

  it('frees the pairs a reason names together, and no other', () => {
    const draft = schedule.extend({ seenAt: instant });
    expect(listNames(draft.meta({ inAnyOrder: { 'a read': ['startsAt', 'seenAt'] } }))).toEqual([
      'startsAt endsAt',
      'endsAt seenAt',
    ]);
    const merged = { inAnyOrder: { 'merged later': ['startsAt', 'endsAt'] } };
    expect(listNames(schedule.meta(merged).optional())).toEqual([]);
    expect(listNames(schedule.meta({ inAnyOrder: { '': ['startsAt', 'endsAt'] } }))).toEqual([
      'startsAt endsAt',
    ]);
    const nested = z.object({ window: schedule.meta(merged), closesAt: instant });
    expect(
      listNames(nested.meta({ inAnyOrder: { 'a late close': ['window', 'closesAt'] } })),
    ).toEqual([]);
  });
});

describe('listUnorderedExports', () => {
  it('says once what each exported schema accepts and how to refuse it', () => {
    const lines = listUnorderedExports('slots.schema.ts', {
      slotInputSchema: z.union([schedule, schedule]),
      LIMIT: 3,
    });
    expect(lines).toEqual([
      "slots.schema.ts slotInputSchema accepts startsAt above endsAt. A Zod object checks each field alone: add .refine(rule, { path: ['endsAt'] }), and the route answers 400. When either order is right, say why with .meta({ inAnyOrder: { reason: ['startsAt', 'endsAt'] } }).",
    ]);
  });

  it('asks for two values when it has none to try', () => {
    const hour = z.string().regex(/^\d{2}h\d{2}$/u);
    const lines = listUnorderedExports('bars.schema.ts', {
      hoursSchema: z.object({ opensAt: hour, closesAt: hour }),
    });
    expect(lines).toEqual([
      "bars.schema.ts hoursSchema could not be tried on opensAt and closesAt: they accept none of the values this check sends. Give both fields two values they accept, the lower first, with .meta({ examples: [lower, higher] }). When either order is right, say why with .meta({ inAnyOrder: { reason: ['opensAt', 'closesAt'] } }).",
    ]);
  });
});
