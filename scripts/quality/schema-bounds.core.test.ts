import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { listUnorderedBounds, listUnorderedExports } from './schema-bounds.core';

const instant = z.iso.datetime({ offset: true });
const slug = z.string().regex(/^[\d-]+$|^[a-z][a-z\d-]*$/u);
const stay = z.object({ arrival: z.iso.date(), departure: z.iso.date() });
const guests = z.object({ minGuests: z.number(), maxGuests: z.number() });
const schedule = z.object({ startsAt: instant, endsAt: instant });
const isOrdered = ({ startsAt, endsAt }: { startsAt: string; endsAt: string }) => startsAt < endsAt;
const inverted = [{ path: 'input', low: 'startsAt', high: 'endsAt' }];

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
    [
      'a rule on dates whose names say no order',
      stay.refine((kept) => kept.arrival < kept.departure),
    ],
    [
      'a rule on dates listed the later first',
      stay.refine((kept) => kept.arrival > kept.departure),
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
  ])('reads %s', (_name, shape, expected) => {
    expect(listNames(z.object(shape))).toEqual([expected]);
  });

  it.each([
    ['slugs', { editionSlug: slug, runnerSlug: slug }],
    ['a date after a text', { name: z.string(), startsAt: instant }],
    ['a number beside a limit', { playerCount: z.number(), maxCount: z.number() }],
    ['two numbers that share a word', { firstBid: z.number(), lastTrick: z.number() }],
    ['one date and one number', { startsAt: instant, end: z.number() }],
    ['two numbers without order', { points: z.number(), rounds: z.number() }],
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
  ])('finds the two dates inside %s', (_name, schema, path) => {
    expect(listUnorderedBounds(schema, 'input')).toEqual([{ ...inverted[0], path }]);
  });

  it('stops at a schema that holds itself', () => {
    const tree: z.ZodType = z.lazy(() => z.object({ ...schedule.shape, children: z.array(tree) }));
    expect(listNames(tree)).toEqual(['startsAt endsAt']);
  });

  it('leaves alone the dates whose schema says why their order is free', () => {
    const free = schedule
      .extend({ seenAt: instant })
      .meta({ datesInAnyOrder: { seenAt: 'a read' } });
    expect(listNames(free)).toEqual(['startsAt endsAt']);
    expect(
      listNames(schedule.meta({ datesInAnyOrder: { startsAt: 'merged later' } }).optional()),
    ).toEqual([]);
    expect(listNames(schedule.meta({ datesInAnyOrder: { endsAt: '' } }))).toEqual([
      'startsAt endsAt',
    ]);
  });
});

describe('listUnorderedExports', () => {
  it('says once what each exported schema accepts and how to refuse it', () => {
    const lines = listUnorderedExports('slots.schema.ts', {
      slotInputSchema: z.union([schedule, schedule]),
      LIMIT: 3,
    });
    expect(lines).toEqual([
      "slots.schema.ts slotInputSchema accepts startsAt after endsAt. A Zod object checks each field alone: add .refine(rule, { path: ['endsAt'] }), and the route answers 400. When either order is right, say why with .meta({ datesInAnyOrder: { endsAt: 'reason' } }).",
    ]);
  });
});
