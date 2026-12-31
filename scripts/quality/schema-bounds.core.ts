import { z } from 'zod';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const FIRST_INSTANT = Date.UTC(2026, 5, 15, 8);
const DATE_SPANS = [HOUR, DAY, 40 * DAY, 400 * DAY];
const NUMBER_SPANS = [1, 10, 60];
const TEXTS_NO_DATE_FIELD_ACCEPTS = ['not a date', 'runner-12', '0612345678'];
const DATE_WRITINGS: readonly ((instant: number) => unknown)[] = [
  (instant) => new Date(instant).toISOString(),
  (instant) => new Date(instant).toISOString().slice(0, 'YYYY-MM-DD'.length),
  (instant) => new Date(instant),
];
const DATE_NAME = /(?:At|On|Date|Day|Time)$|^(?:since|until)$/u;
const OPPOSED_WORDS = [
  ['start', 'end'],
  ['starts', 'ends'],
  ['opens', 'closes'],
  ['created', 'expires'],
  ['since', 'until'],
  ['min', 'max'],
  ['minimum', 'maximum'],
  ['lowest', 'highest'],
  ['lower', 'upper'],
  ['low', 'high'],
  ['first', 'last'],
] as const;

const freeDatesSchema = z.object({ datesInAnyOrder: z.record(z.string(), z.string().min(1)) });

interface Range {
  readonly early: unknown;
  readonly late: unknown;
}

interface Field {
  readonly name: string;
  readonly schema: z.ZodType;
}

export interface UnorderedBounds {
  readonly path: string;
  readonly low: string;
  readonly high: string;
}

function isSchema(value: unknown): value is z.ZodType {
  return value instanceof z.ZodType;
}

function isField(field: { readonly name: string; readonly schema: unknown }): field is Field {
  return isSchema(field.schema);
}

function canHold(schema: z.ZodType, value: unknown): boolean {
  return schema.safeParse(value).success;
}

function listDateRanges({ name, schema }: Field): readonly Range[] {
  const isDateOnly = !TEXTS_NO_DATE_FIELD_ACCEPTS.some((text) => canHold(schema, text));
  if (!isDateOnly && !DATE_NAME.test(name)) return [];
  return DATE_WRITINGS.filter((write) => canHold(schema, write(FIRST_INSTANT))).flatMap((write) =>
    DATE_SPANS.map((span) => ({ early: write(FIRST_INSTANT), late: write(FIRST_INSTANT + span) })),
  );
}

function listNumberRanges({ schema }: Field): readonly Range[] {
  return canHold(schema, 1) ? NUMBER_SPANS.map((span) => ({ early: 1, late: 1 + span })) : [];
}

function splitWords(name: string): readonly string[] {
  return name.split(/(?=[A-Z])/u).map((word) => word.toLowerCase());
}

function isNamedBefore(low: Field, high: Field): boolean {
  const words = splitWords(low.name);
  return OPPOSED_WORDS.some(([before, after]) =>
    words.some(
      (word, index) =>
        word === before && words.with(index, after).join() === splitWords(high.name).join(),
    ),
  );
}

function sortBounds(first: Field, second: Field): readonly [Field, Field] {
  return isNamedBefore(second, first) ? [second, first] : [first, second];
}

function listRanges(low: Field, high: Field): readonly Range[] {
  const dates = listDateRanges(low);
  if (listDateRanges(high).length > 0) return dates;
  const areNumbers = listNumberRanges(high).length > 0 && isNamedBefore(low, high);
  return areNumbers ? listNumberRanges(low) : [];
}

// Stryker disable BlockStatement: equivalent mutant, undefined and false both say the rule did not refuse
function isRefusedBy(check: z.core.$ZodCheck<never>, bounds: object): boolean {
  try {
    return !z.custom<never>().check(check).safeParse(bounds).success;
  } catch {
    return false;
  }
}
// Stryker restore BlockStatement

function isRefused(layers: readonly z.ZodType[], bounds: object): boolean {
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, a check that is no check throws, which refuses nothing
  return layers.flatMap(({ def }) => def.checks ?? []).some((check) => isRefusedBy(check, bounds));
}

function isOrderHeld(low: Field, high: Field, layers: readonly z.ZodType[]): boolean {
  return listRanges(low, high).some(({ early, late }) => {
    const isUprightRefused = isRefused(layers, { [low.name]: early, [high.name]: late });
    const isInvertedRefused = isRefused(layers, { [low.name]: late, [high.name]: early });
    if (isNamedBefore(low, high)) return isInvertedRefused && !isUprightRefused;
    return isInvertedRefused !== isUprightRefused;
  });
}

function isDeclaredFree(low: Field, high: Field, layers: readonly z.ZodType[]): boolean {
  return layers.some((layer) => {
    const free = freeDatesSchema.safeParse(layer.meta()).data?.datesInAnyOrder ?? {};
    return low.name in free || high.name in free;
  });
}

function listFields(schema: z.ZodObject): readonly Field[] {
  // Stryker disable next-line MethodExpression: equivalent mutant, every field of a ZodObject is a schema, and the filter only types it
  return Object.entries(schema.shape)
    .map(([name, field]) => ({ name, schema: field }))
    .filter(isField);
}

function listUnorderedFields(
  schema: z.ZodObject,
  layers: readonly z.ZodType[],
  path: string,
): readonly UnorderedBounds[] {
  const fields = listFields(schema);
  return fields
    .flatMap((first, index) => fields.slice(index + 1).map((second) => sortBounds(first, second)))
    .filter(
      ([low, high]) =>
        listRanges(low, high).length > 0 &&
        !isDeclaredFree(low, high, layers) &&
        !isOrderHeld(low, high, layers),
    )
    .map(([low, high]) => ({ path, low: low.name, high: high.name }));
}

function describeVariant(schema: z.ZodObject): string {
  const literals = listFields(schema).flatMap(({ schema: field }) =>
    field instanceof z.ZodLiteral ? [...field.values].map(String) : [],
  );
  return literals.length === 0 ? '' : `(${literals.join()})`;
}

function listInnerSchemas(schema: z.ZodType): readonly z.ZodType[] {
  // Stryker disable next-line MethodExpression: equivalent mutant, a lazy schema gives a schema, and the filter only types it
  if (schema instanceof z.ZodLazy) return [schema.unwrap()].filter(isSchema);
  return Object.values(schema.def)
    .flatMap((value: unknown) => value)
    .filter(isSchema);
}

export function listUnorderedBounds(
  schema: z.ZodType,
  path: string,
  outerLayers: readonly z.ZodType[] = [],
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, no schema is equal to a text
  ancestors: readonly z.ZodType[] = [],
): readonly UnorderedBounds[] {
  if (ancestors.includes(schema)) return [];
  const layers = [...outerLayers, schema];
  const lineage = [...ancestors, schema];
  if (schema instanceof z.ZodObject) {
    const here = `${path}${describeVariant(schema)}`;
    return [
      ...listUnorderedFields(schema, layers, here),
      ...listFields(schema).flatMap((field) =>
        listUnorderedBounds(field.schema, `${here}.${field.name}`, [], lineage),
      ),
    ];
  }
  return listInnerSchemas(schema).flatMap((inner) =>
    listUnorderedBounds(inner, path, layers, lineage),
  );
}

export function listUnorderedExports(
  file: string,
  exported: Readonly<Record<string, unknown>>,
): readonly string[] {
  const found = Object.entries(exported).flatMap(([name, value]) =>
    isSchema(value) ? listUnorderedBounds(value, name) : [],
  );
  return [...new Set(found.map((bounds) => describeUnorderedBounds(file, bounds)))];
}

function describeUnorderedBounds(file: string, { path, low, high }: UnorderedBounds): string {
  return (
    `${file} ${path} accepts ${low} after ${high}. A Zod object checks each field alone: add ` +
    `.refine(rule, { path: ['${high}'] }), and the route answers 400. When either order is right, ` +
    `say why with .meta({ datesInAnyOrder: { ${high}: 'reason' } }).`
  );
}
