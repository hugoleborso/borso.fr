import { z } from 'zod';
import {
  type BoundKind,
  isSchema,
  listInnerSchemas,
  listTriedPairs,
  listWrapped,
  readBoundKind,
  type TriedPair,
} from './schema-bounds-trials.core';

const ROW_AS_ITS_AUTHOR_SAW_IT = 'seen';
const DATE_NAME = /(?:At|On|Date|Day|Time)$|^(?:since|until)$/u;
const NO_WORD = '';
const OPPOSED_WORDS = [
  ['start', 'end'],
  ['start', 'stop'],
  ['starts', 'ends'],
  ['begin', 'end'],
  ['opens', 'closes'],
  ['opening', 'closing'],
  ['created', 'expires'],
  ['since', 'until'],
  ['from', 'to'],
  ['min', 'max'],
  ['minimum', 'maximum'],
  ['min', NO_WORD],
  ['minimum', NO_WORD],
  [NO_WORD, 'max'],
  [NO_WORD, 'maximum'],
  ['lowest', 'highest'],
  ['lower', 'upper'],
  ['low', 'high'],
  ['first', 'last'],
  ['earliest', 'latest'],
  ['arrival', 'departure'],
] as const;

const freeOrderSchema = z.object({
  inAnyOrder: z.record(z.string().min(1), z.array(z.string())),
});

interface Field {
  readonly path: readonly string[];
  readonly name: string;
  readonly schema: z.ZodType;
}

export interface UnorderedBounds {
  readonly path: string;
  readonly low: string;
  readonly high: string;
  readonly isTried: boolean;
}

function splitWords(name: string): readonly string[] {
  return name.split(/(?=[A-Z])|[._]/u).map((word) => word.toLowerCase());
}

function readNameAround(name: string, word: string): string | undefined {
  const words = splitWords(name);
  if (word === NO_WORD) return words.join();
  return words.includes(word) ? words.toSpliced(words.indexOf(word), 1).join() : undefined;
}

function isNamedBefore(low: Field, high: Field): boolean {
  return OPPOSED_WORDS.some(([before, after]) => {
    const around = readNameAround(low.name, before);
    return around !== undefined && around === readNameAround(high.name, after);
  });
}

function areNamedAlike(first: Field, second: Field): boolean {
  const [words, others] = [splitWords(first.name), splitWords(second.name)];
  const shared = words.filter((word, index) => word === others[index]);
  return words.length === others.length && shared.length > 0 && shared.length === words.length - 1;
}

function sortBounds(first: Field, second: Field): readonly [Field, Field] {
  return isNamedBefore(second, first) ? [second, first] : [first, second];
}

function readSharedKind(low: Field, high: Field, isTuple: boolean): BoundKind | undefined {
  const isOpposed = isNamedBefore(low, high);
  const [lowKind, highKind] = [low, high].map((field) =>
    readBoundKind(field.schema, isOpposed || DATE_NAME.test(field.name)),
  );
  const kind = lowKind === highKind ? lowKind : undefined;
  if (isOpposed) return kind ?? 'unknown';
  const isAsked = kind !== 'number' || isTuple || areNamedAlike(low, high);
  return isAsked ? kind : undefined;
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

function placeAt(path: readonly string[], value: unknown): object {
  return Object(path.reduceRight((inner, key) => ({ [key]: inner }), value));
}

function isOrderHeld(
  [low, high]: readonly [Field, Field],
  tried: TriedPair,
  layers: readonly z.ZodType[],
  isTuple: boolean,
): boolean {
  const orders = tried.low.flatMap((early) =>
    tried.high.map((late) => {
      const bounds = { ...placeAt(low.path, early.value), ...placeAt(high.path, late.value) };
      return {
        isInverted: early.rank > late.rank,
        // Stryker disable next-line ArrayDeclaration: equivalent mutant, the two bounds take their own places
        isAccepted: !isRefused(layers, isTuple ? Object.assign([], bounds) : bounds),
      };
    }),
  );
  return (
    orders.some(({ isInverted, isAccepted }) => !isInverted && isAccepted) &&
    !orders.some(({ isInverted, isAccepted }) => isInverted && isAccepted)
  );
}

function isDeclaredFree(low: Field, high: Field, layers: readonly z.ZodType[]): boolean {
  return layers.some((layer) => {
    const free = freeOrderSchema.safeParse(layer.meta()).data?.inAnyOrder ?? {};
    return Object.values(free).some((names) =>
      [low, high].every(
        ({ name, path }) => names.includes(name) || names.includes(String(path[0])),
      ),
    );
  });
}

function listObjects(schema: z.ZodType): readonly z.ZodObject[] {
  return schema instanceof z.ZodObject ? [schema] : listWrapped(schema).flatMap(listObjects);
}

function listOwnFields(schema: z.ZodObject | z.ZodTuple): readonly Field[] {
  const fields = schema instanceof z.ZodTuple ? { ...schema.def.items } : schema.shape;
  return Object.entries(fields).flatMap(([name, field]: readonly [string, unknown]) =>
    // Stryker disable next-line ConditionalExpression,ArrayDeclaration: equivalent mutant, every field of a ZodObject is a schema, and the test only types it
    isSchema(field) ? [{ path: [name], name, schema: field }] : [],
  );
}

function listDeepFields(
  schema: z.ZodObject | z.ZodTuple,
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, no schema is equal to a text
  ancestors: readonly z.ZodType[] = [],
): readonly Field[] {
  if (ancestors.includes(schema)) return [];
  return listOwnFields(schema).flatMap((field) => {
    const objects = listObjects(field.schema);
    if (objects.length === 0) return [field];
    if (field.name === ROW_AS_ITS_AUTHOR_SAW_IT) return [];
    return objects
      .flatMap((inner) => listDeepFields(inner, [...ancestors, schema]))
      .map(({ path, schema: deep }) => ({
        path: [...field.path, ...path],
        name: [...field.path, ...path].join('.'),
        schema: deep,
      }));
  });
}

function judgePair(
  [low, high]: readonly [Field, Field],
  layers: readonly z.ZodType[],
  path: string,
): readonly UnorderedBounds[] {
  const isTuple = layers.some((layer) => layer instanceof z.ZodTuple);
  const kind = isDeclaredFree(low, high, layers) ? undefined : readSharedKind(low, high, isTuple);
  if (kind === undefined) return [];
  const pairs = listTriedPairs(low.schema, high.schema, kind);
  const isHeld = pairs.some(
    (pair) =>
      isOrderHeld([low, high], pair, layers, isTuple) ||
      (!isNamedBefore(low, high) &&
        isOrderHeld([high, low], { low: pair.high, high: pair.low }, layers, isTuple)),
  );
  return isHeld ? [] : [{ path, low: low.name, high: high.name, isTried: pairs.length > 0 }];
}

function listUnorderedFields(
  schema: z.ZodObject | z.ZodTuple,
  layers: readonly z.ZodType[],
  path: string,
): readonly UnorderedBounds[] {
  const fields = listDeepFields(schema);
  return fields.flatMap((first, index) =>
    fields
      .slice(index + 1)
      .filter((second) => second.path[0] !== first.path[0])
      .flatMap((second) => judgePair(sortBounds(first, second), layers, path)),
  );
}

function listFieldsOfSide(side: unknown): readonly Field[] {
  // Stryker disable next-line ArrayDeclaration,ConditionalExpression: equivalent mutant, each side is a schema, and the test only types it
  return isSchema(side) ? listObjects(side).flatMap((object) => listDeepFields(object)) : [];
}

function listUnorderedAcross(
  { def }: z.ZodIntersection,
  layers: readonly z.ZodType[],
  path: string,
): readonly UnorderedBounds[] {
  const right = listFieldsOfSide(def.right);
  return listFieldsOfSide(def.left).flatMap((first) =>
    right
      .filter((second) => second.path[0] !== first.path[0])
      .flatMap((second) => judgePair(sortBounds(first, second), layers, path)),
  );
}

function describeVariant(schema: z.ZodObject): string {
  const literals = listOwnFields(schema).flatMap(({ schema: field }) =>
    field instanceof z.ZodLiteral ? [...field.values].map(String) : [],
  );
  return literals.length === 0 ? '' : `(${literals.join()})`;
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
      ...listOwnFields(schema).flatMap((field) =>
        listUnorderedBounds(field.schema, `${here}.${field.name}`, [], lineage),
      ),
    ];
  }
  return [
    ...(schema instanceof z.ZodTuple ? listUnorderedFields(schema, layers, path) : []),
    ...(schema instanceof z.ZodIntersection ? listUnorderedAcross(schema, layers, path) : []),
    ...listInnerSchemas(schema).flatMap((inner) =>
      listUnorderedBounds(inner, path, schema instanceof z.ZodTuple ? [] : layers, lineage),
    ),
  ];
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

function describeUnorderedBounds(
  file: string,
  { path, low, high, isTried }: UnorderedBounds,
): string {
  const wayOut =
    `When either order is right, say why with ` +
    `.meta({ inAnyOrder: { reason: ['${low}', '${high}'] } }).`;
  if (!isTried) {
    return (
      `${file} ${path} says nothing this check can read about the order of ${low} and ${high}. ` +
      `Add .refine(rule, { path: ['${high}'] }), and give both fields two values they accept, the ` +
      `lower first, with .meta({ examples: [lower, higher] }). ${wayOut}`
    );
  }
  return (
    `${file} ${path} accepts ${low} above ${high}. A Zod object checks each field alone: add ` +
    `.refine(rule, { path: ['${high}'] }), and the route answers 400. ${wayOut}`
  );
}
