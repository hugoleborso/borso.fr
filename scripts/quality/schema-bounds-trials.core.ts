import { z } from 'zod';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const YEARS_TRIED = [1990, 2000, 2026, 2050, 2100];
const DELAYS_TRIED = [0, HOUR, DAY, 40 * DAY];
const INSTANTS = YEARS_TRIED.flatMap((year) =>
  DELAYS_TRIED.map((delay) => Date.UTC(year, 5, 15, 8) + delay),
);
const USUAL_NUMBERS = [0, 1, 2, 3, 4, 5, 11, 60, 100, 1000, 2026, 100_000];
const STEPS_FROM_A_LIMIT = [-60, -10, -1, 0, 1, 10, 60];
const WORDS = 'not a date';
const TEXTS_NO_DATE_FIELD_ACCEPTS = ['runner-12', '0612345678'];
const DATED_EXAMPLE = /^\d{4}(?:-\d{2}){0,2}(?:T|$)|^\d{2}:\d{2}/u;
const NUMBER_SCHEMAS = [z.ZodNumber, z.ZodBigInt];
const DATE_SCHEMAS = [z.ZodDate, z.ZodISODateTime, z.ZodISODate];
const TIME_SCHEMAS = [z.ZodISOTime];
const FEWEST_TRIED = 2;
const CONTAINERS = [z.ZodArray, z.ZodObject, z.ZodRecord, z.ZodTuple, z.ZodMap, z.ZodSet];

interface Writing {
  readonly grain: number;
  readonly write: (source: number) => unknown;
}

const writeIso = (instant: number) => new Date(instant).toISOString();
const DATE_WRITINGS: readonly Writing[] = [
  { grain: HOUR, write: writeIso },
  { grain: DAY, write: (instant) => writeIso(instant).slice(0, 'YYYY-MM-DD'.length) },
  { grain: HOUR, write: (instant) => new Date(instant) },
];
const TIME_WRITINGS: readonly Writing[] = [
  {
    grain: 1,
    write: (instant) => writeIso(instant).slice('YYYY-MM-DDT'.length, -':00.000Z'.length),
  },
  { grain: 1, write: (instant) => writeIso(instant).slice('YYYY-MM-DDT'.length, -'.000Z'.length) },
];
const NUMBER_WRITINGS: readonly Writing[] = [
  { grain: 0, write: (number) => number },
  { grain: 0, write: String },
];

export type BoundKind = 'number' | 'date' | 'time' | 'unknown';

interface Trial {
  readonly rank: number;
  readonly value: unknown;
}

export interface TriedPair {
  readonly low: readonly Trial[];
  readonly high: readonly Trial[];
}

const examplesSchema = z.object({ examples: z.array(z.unknown()) });
const leafSchema = z.looseObject({
  type: z.union([z.string(), z.array(z.string())]).default([]),
  format: z.string().optional(),
  const: z.unknown().optional(),
  enum: z.array(z.unknown()).optional(),
  minimum: z.number().optional(),
  maximum: z.number().optional(),
  exclusiveMinimum: z.number().optional(),
  exclusiveMaximum: z.number().optional(),
  multipleOf: z.number().default(1),
});
type Leaf = z.infer<typeof leafSchema>;
const alternativesSchema = z.looseObject({
  anyOf: z.array(z.unknown()).default([]),
  oneOf: z.array(z.unknown()).default([]),
});

export function isSchema(value: unknown): value is z.ZodType {
  return value instanceof z.ZodType;
}

export function listInnerSchemas(schema: z.ZodType): readonly z.ZodType[] {
  // Stryker disable next-line MethodExpression: equivalent mutant, a lazy schema gives a schema, and the filter only types it
  if (schema instanceof z.ZodLazy) return [schema.unwrap()].filter(isSchema);
  return Object.values(schema.def)
    .flatMap((value: unknown) => value)
    .filter(isSchema);
}

function flattenLeaves(json: unknown): readonly Leaf[] {
  const { anyOf, oneOf } = alternativesSchema.parse(json);
  const alternatives = [...anyOf, ...oneOf];
  return alternatives.length === 0 ? [leafSchema.parse(json)] : alternatives.flatMap(flattenLeaves);
}

function listLeaves(schema: z.ZodType): readonly Leaf[] {
  return (['input', 'output'] as const)
    .flatMap((io) =>
      // Stryker disable next-line StringLiteral: equivalent mutant, Zod throws on 'throw' alone
      flattenLeaves(z.toJSONSchema(schema, { io, unrepresentable: 'any' })),
    )
    .filter(({ type }) => type !== 'null');
}

function canHold(schema: z.ZodType, value: unknown): boolean {
  return schema.safeParse(value).success;
}

export function listWrapped(schema: z.ZodType): readonly z.ZodType[] {
  const isContainer = CONTAINERS.some((container) => schema instanceof container);
  return isContainer ? [] : listInnerSchemas(schema);
}

function isMadeOf(
  schema: z.ZodType,
  kinds: readonly (typeof NUMBER_SCHEMAS | typeof DATE_SCHEMAS | typeof TIME_SCHEMAS)[number][],
): boolean {
  return (
    kinds.some((kind) => schema instanceof kind) ||
    listWrapped(schema).some((inner) => isMadeOf(inner, kinds))
  );
}

function readExamples(schema: z.ZodType): readonly unknown[] {
  const own = examplesSchema.safeParse(schema.meta()).data?.examples;
  return (own ?? listWrapped(schema).flatMap(readExamples)).filter((example) =>
    canHold(schema, example),
  );
}

function isWrittenAs(schema: z.ZodType, writings: readonly Writing[]): boolean {
  return writings.some(({ write }) => INSTANTS.some((instant) => canHold(schema, write(instant))));
}

function canBecomeNumber(schema: z.ZodType): boolean {
  return NUMBER_WRITINGS.some(({ write }) =>
    listNumbersToTry([schema]).some((number) =>
      ['number', 'bigint'].includes(typeof schema.safeParse(write(number)).data),
    ),
  );
}

const isDatedExample = (example: string) => DATED_EXAMPLE.test(example);

function isFreeText({ type, format, enum: values, const: only }: Leaf): boolean {
  return type.includes('string') && [format, values, only].every((limit) => limit === undefined);
}

function isDatedText(schema: z.ZodType, isNamedAsBound: boolean): boolean {
  if (!listLeaves(schema).some(isFreeText)) return false;
  const examples = readExamples(schema).map(String);
  return isNamedAsBound || (examples.length > 0 && examples.every(isDatedExample));
}

export function readBoundKind(schema: z.ZodType, isNamedAsBound: boolean): BoundKind | undefined {
  const textKind = isDatedText(schema, isNamedAsBound) ? 'date' : undefined;
  if (canHold(schema, WORDS)) return textKind;
  if (isMadeOf(schema, DATE_SCHEMAS)) return 'date';
  if (isMadeOf(schema, TIME_SCHEMAS)) return 'time';
  if (isMadeOf(schema, NUMBER_SCHEMAS) || canBecomeNumber(schema)) return 'number';
  if (TEXTS_NO_DATE_FIELD_ACCEPTS.some((text) => canHold(schema, text))) return textKind;
  if (isWrittenAs(schema, DATE_WRITINGS)) return 'date';
  return isWrittenAs(schema, TIME_WRITINGS) ? 'time' : textKind;
}

function listLimits(leaves: readonly Leaf[]): readonly number[] {
  // Stryker disable MethodExpression,ArrayDeclaration,ConditionalExpression: equivalent mutant, no number field accepts what the filter drops
  const limits = leaves
    .flatMap((leaf) => [
      leaf.minimum,
      leaf.maximum,
      leaf.exclusiveMinimum,
      leaf.exclusiveMaximum,
      leaf.const,
      ...(leaf.enum ?? []),
    ])
    .filter((limit) => typeof limit === 'number');
  // Stryker restore MethodExpression,ArrayDeclaration,ConditionalExpression
  return [...new Set(limits)];
}

function listNumbersToTry(schemas: readonly z.ZodType[]): readonly number[] {
  const leaves = schemas.flatMap(listLeaves);
  const limits = listLimits(leaves);
  // Stryker disable next-line ArithmeticOperator: equivalent mutant, the steps are the same on both sides
  const near = limits.flatMap((limit) => STEPS_FROM_A_LIMIT.map((step) => limit + step));
  const between = limits.flatMap((limit) => limits.map((other) => (2 * limit + other) / 3));
  const numbers = [...USUAL_NUMBERS, ...near, ...between];
  const multiples = leaves.flatMap(({ multipleOf }) =>
    numbers.flatMap((number) => {
      const multiple = Math.ceil(number / multipleOf);
      return [multiple * multipleOf, (multiple + 1) * multipleOf];
    }),
  );
  return [...new Set([...numbers, ...multiples])];
}

function listTrials(schema: z.ZodType, written: readonly Trial[]): readonly Trial[] {
  return written.flatMap(({ rank, value }) => {
    const parsed = schema.safeParse(value);
    return parsed.success ? [{ rank, value: parsed.data }] : [];
  });
}

function writeAll(sources: readonly number[], { write }: Writing, grain: number): readonly Trial[] {
  return sources.map((source) => ({
    rank: grain === 0 ? source : Math.floor(source / grain),
    value: write(source),
  }));
}

function isTried(schema: z.ZodType, trials: readonly Trial[]): boolean {
  if (new Set(trials.map(({ rank }) => rank)).size >= FEWEST_TRIED) return true;
  return trials.length > 0 && listLeaves(schema).every((leaf) => leaf.const !== undefined);
}

export function listTriedPairs(
  low: z.ZodType,
  high: z.ZodType,
  kind: BoundKind,
): readonly TriedPair[] {
  const examples = [low, high].map((schema) =>
    readExamples(schema).map((value, rank) => ({ rank, value })),
  );
  const writings = {
    number: NUMBER_WRITINGS,
    date: DATE_WRITINGS,
    time: TIME_WRITINGS,
    unknown: [],
  }[kind];
  const sources =
    kind === 'number'
      ? listNumbersToTry([low, high])
      : INSTANTS.map((instant) => (kind === 'time' ? instant % DAY : instant));
  return [
    ...writings.flatMap((lowWriting) =>
      writings.map((highWriting) => {
        const grain = Math.max(lowWriting.grain, highWriting.grain);
        return {
          low: listTrials(low, writeAll(sources, lowWriting, grain)),
          high: listTrials(high, writeAll(sources, highWriting, grain)),
        };
      }),
    ),
    ...examples.map((written) => ({
      low: listTrials(low, written),
      high: listTrials(high, written),
    })),
  ].filter((pair) => isTried(low, pair.low) && isTried(high, pair.high));
}
