import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { listUnorderedBounds, listUnorderedExports } from './schema-bounds.core';

const instant = z.iso.datetime({ offset: true });
const slug = z.string().regex(/^[\d-]+$|^[a-z][a-z\d-]*$/u);
const visit = z.object({ booked: z.iso.date(), paid: z.iso.date() });
const guests = z.object({ minGuests: z.number(), maxGuests: z.number() });
const schedule = z.object({ startsAt: instant, endsAt: instant });
const isOrdered = ({ startsAt, endsAt }: { startsAt: string; endsAt: string }) => startsAt < endsAt;
const week = z.string().regex(/^\d{4}-S\d{2}$/u);
const slot = z.enum(['morning', 'evening']);
const start = z.object({ startsAt: instant });
const end = z.object({ endsAt: instant });
const isJoinOrdered = (kept: object) => isOrdered(schedule.parse(kept));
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
    [
      'a rule on free texts named as opposites',
      z.object({ start: z.string(), end: z.string() }).refine((kept) => kept.start <= kept.end),
    ],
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
      'texts named as opposites among other words',
      { keyEnd: z.string(), keyStart: z.string() },
      'keyStart keyEnd',
    ],
    [
      'free texts whose names end as dates',
      { bookedOn: z.string(), paidOn: z.string() },
      'bookedOn paidOn',
    ],
    ['weeks', { startWeek: week, endWeek: week }, 'startWeek endWeek'],
    ['weeks in snake case', { start_week: week, end_week: week }, 'start_week end_week'],
    ['weeks named from and to', { fromWeek: week, toWeek: week }, 'fromWeek toWeek'],
    ['words of a list', { startSlot: slot, endSlot: slot }, 'startSlot endSlot'],
    ['a number beside a text', { minimum: z.number(), maximum: z.string() }, 'minimum maximum'],
    ['a number under its most', { maxRounds: z.number(), rounds: z.number() }, 'rounds maxRounds'],
    ['a number over its least', { rounds: z.number(), minRounds: z.number() }, 'minRounds rounds'],
    [
      'a date inside one of two shapes and one beside it',
      { window: z.union([z.object({ startsAt: instant }), z.string()]), endsAt: instant },
      'window.startsAt endsAt',
    ],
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
    ['a number whose name goes on', { loopKm: z.number(), loopCostEuros: z.number() }],
    [
      'two numbers that share one word of three',
      { firstLoopKm: z.number(), lastLoopCents: z.number() },
    ],
    ['a number named after another', { price: z.number(), priceCents: z.number() }],
    ['the row its author saw', { startsAt: instant, seen: z.object({ startsAt: instant }) }],
    ['bounds their own limits keep apart', { minSeats: z.int().max(4), maxSeats: z.int().min(5) }],
    ['one date and one number', { startsAt: instant, end: z.number() }],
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
    const node = z.object({
      opensAt: instant,
      get parent(): z.ZodType {
        return node.optional();
      },
    });
    expect(listNames(node)).toEqual([]);
  });

  it('names the two bounds of a tuple, dates or numbers, until a rule orders them', () => {
    const range = z.tuple([z.number(), z.number()]);
    expect(listNames(range)).toEqual(['0 1']);
    expect(listNames(range.optional())).toEqual(['0 1']);
    expect(listNames(range.refine(([low, high]) => low <= high))).toEqual([]);
    expect(listNames(z.tuple([instant, z.string(), instant]))).toEqual(['0 2']);
  });

  it('accepts a rule that orders a date inside a field and one beside it', () => {
    const booking = z.object({ window: z.object({ startsAt: instant }), endsAt: instant });
    expect(listNames(booking.refine((kept) => kept.window.startsAt < kept.endsAt))).toEqual([]);
  });

  it('takes two examples and a rule for an order whose format it does not know', () => {
    const dated = week.meta({ examples: ['2026-S30', '2026-S45'] });
    const weeks = z.object({ startWeek: dated, endWeek: dated });
    const isWeekOrdered = (kept: z.infer<typeof weeks>) => kept.startWeek <= kept.endWeek;
    expect(listUnorderedBounds(weeks, 'input')).toEqual([
      { path: 'input', low: 'startWeek', high: 'endWeek', isTried: true },
    ]);
    expect(listNames(weeks.refine(isWeekOrdered))).toEqual([]);
  });

  it.each<[string, z.ZodType<object>]>([
    ['.and', start.and(end)],
    ['.and, the later first', end.and(start)],
    ['.and twice', start.and(z.object({ name: z.string() })).and(end)],
    ['.and on one of two shapes', z.union([start, z.object({ name: z.string() })]).and(end)],
    ['.and on an object once transformed', start.transform((kept) => kept).and(end)],
  ])('names two bounds in two objects joined by %s, until a rule orders them', (_name, joined) => {
    expect(listUnorderedBounds(joined, 'input')).toEqual(inverted);
    expect(listNames(joined.refine(isJoinOrdered))).toEqual([]);
    expect(listNames(joined.meta({ inAnyOrder: { free: ['startsAt', 'endsAt'] } }))).toEqual([]);
  });

  it('leaves one field two joined objects share, and what holds no object', () => {
    expect(listNames(start.and(start))).toEqual([]);
    expect(listNames(end.and(z.record(z.string(), z.unknown())))).toEqual([]);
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
      "bars.schema.ts hoursSchema says nothing this check can read about the order of opensAt and closesAt. Add .refine(rule, { path: ['closesAt'] }), and give both fields two values they accept, the lower first, with .meta({ examples: [lower, higher] }). When either order is right, say why with .meta({ inAnyOrder: { reason: ['opensAt', 'closesAt'] } }).",
    ]);
  });
});
