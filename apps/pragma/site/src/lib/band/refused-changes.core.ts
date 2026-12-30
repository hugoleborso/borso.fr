import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import { z } from 'zod';

const collectionNameSchema = z.enum(BAND_COLLECTION_NAMES);

const changedThingSchema = z.object({
  collection: collectionNameSchema,
  key: z.string(),
  name: z.string().nullable(),
});

const changeMetadataSchema = z.object({
  memberId: z.string(),
  madeAt: z.number(),
  serverErrors: z.number(),
  tries: z.number(),
  isOverdueReported: z.boolean(),
  things: z.array(changedThingSchema),
  input: z.unknown().optional(),
});

const keptMutationSchema = z.object({
  collection: collectionNameSchema,
  type: z.enum(['insert', 'update', 'delete']),
  key: z.string(),
  original: z.record(z.string(), z.unknown()),
  modified: z.record(z.string(), z.unknown()),
  changes: z.record(z.string(), z.unknown()),
});

const refusedChangeSchema = z.object({
  key: z.string(),
  memberId: z.string(),
  request: z.string(),
  metadata: changeMetadataSchema,
  mutations: z.array(keptMutationSchema),
  status: z.number(),
  body: z.unknown(),
  refusedAt: z.number(),
});

export type ChangedThing = Readonly<z.infer<typeof changedThingSchema>>;
export type ChangeMetadata = Readonly<z.infer<typeof changeMetadataSchema>>;
export type KeptMutation = Readonly<z.infer<typeof keptMutationSchema>>;
export type RefusedChange = z.infer<typeof refusedChangeSchema>;

export interface MutationToKeep {
  readonly type: string;
  readonly key: unknown;
  readonly original: unknown;
  readonly modified: unknown;
  readonly changes: object;
  readonly collection: { readonly id: string };
}

// @FollowsBlueprint core-parse-untrusted
export function readChangeMetadata(metadata: unknown): ChangeMetadata {
  return changeMetadataSchema.parse(metadata);
}

export function describeNewChange(memberId: string, madeAt: number, input?: unknown) {
  return {
    memberId,
    madeAt,
    serverErrors: 0,
    tries: 0,
    isOverdueReported: false,
    things: [],
    input,
  } satisfies ChangeMetadata;
}

// @FollowsBlueprint core-projection
export function describeMutations(mutations: readonly MutationToKeep[]): KeptMutation[] {
  return mutations.map(({ collection, type, key, original, modified, changes }) =>
    keptMutationSchema.parse({
      collection: collection.id,
      type,
      key,
      original,
      modified,
      changes,
    }),
  );
}

// @FollowsBlueprint core-projection
export function selectCarriedChanges(shown: MutationToKeep, kept: readonly KeptMutation[]) {
  const first = kept.find(
    (sent) => sent.collection === shown.collection.id && sent.key === shown.key,
  );
  const isCarried = ([field]: [string, unknown]) =>
    first === undefined || field in first.original || field in first.changes;
  return Object.fromEntries(Object.entries(shown.changes).filter(isCarried));
}

export interface ThingToDescribe {
  readonly collection: BandCollectionName;
  readonly key: string;
  readonly row: object | undefined;
}

export interface BandDescription {
  readonly findRow: (collection: BandCollectionName, key: string) => object | undefined;
  readonly describe: (collection: BandCollectionName) => {
    readonly links: Readonly<Record<string, BandCollectionName | undefined>>;
    readonly nameField: string | null;
    readonly namedBy: string | null;
  };
}

function readText(row: object, field: string): string | null {
  const value: unknown = Reflect.get(row, field);
  return typeof value === 'string' ? value : null;
}

function listLinked(row: object, links: Readonly<Record<string, BandCollectionName | undefined>>) {
  return Object.entries(links).flatMap(([field, collection]) => {
    const key = readText(row, field);
    return collection === undefined || key === null ? [] : [{ field, collection, key }];
  });
}

export function isSameThing(
  left: Pick<ChangedThing, 'collection' | 'key'>,
  right: Pick<ChangedThing, 'collection' | 'key'>,
): boolean {
  return left.collection === right.collection && left.key === right.key;
}

export function nameThing(
  { collection, row }: ThingToDescribe,
  band: BandDescription,
): string | null {
  const { links, nameField, namedBy } = band.describe(collection);
  if (row === undefined) return null;
  if (nameField !== null) return readText(row, nameField);
  const naming = listLinked(row, links).find(({ field }) => field === namedBy);
  if (naming === undefined) return null;
  return nameThing({ ...naming, row: band.findRow(naming.collection, naming.key) }, band);
}

// @FollowsBlueprint core-projection
export function nameSubject(things: readonly ChangedThing[], name: string | null): ChangedThing[] {
  return things.map((thing, index) => (index === 0 ? { ...thing, name } : thing));
}

// @FollowsBlueprint core-projection
export function listThings(
  { collection, key, row }: ThingToDescribe,
  band: BandDescription,
  known: readonly ChangedThing[] = [],
): readonly ChangedThing[] {
  if (known.some((thing) => isSameThing(thing, { collection, key }))) return known;
  const { links } = band.describe(collection);
  const name = nameThing({ collection, key, row }, band);
  const linked = row === undefined ? [] : listLinked(row, links);
  return linked.reduce<readonly ChangedThing[]>(
    (things, link) =>
      listThings({ ...link, row: band.findRow(link.collection, link.key) }, band, things),
    [...known, { collection, key, name }],
  );
}

export interface AcceptedChange {
  readonly memberId: string;
  readonly madeAt: number;
  readonly subject: KeptMutation;
}

function isWithin(fields: object, others: object): boolean {
  return Object.keys(fields).every((field) => Object.hasOwn(others, field));
}

function isReplacedBy(refused: RefusedChange, { subject }: AcceptedChange): boolean {
  const [refusedSubject] = refused.mutations;
  if (subject.type === 'delete') {
    return refused.metadata.things.some((thing) => isSameThing(thing, subject));
  }
  if (refusedSubject === undefined || !isSameThing(refusedSubject, subject)) return false;
  return refusedSubject.type === subject.type && isWithin(refusedSubject.changes, subject.changes);
}

// @FollowsBlueprint core-decision
export function selectReplacedRefusals(
  refusals: readonly RefusedChange[],
  accepted: AcceptedChange,
): RefusedChange[] {
  return refusals.filter(
    (refused) =>
      refused.memberId === accepted.memberId &&
      refused.metadata.madeAt <= accepted.madeAt &&
      isReplacedBy(refused, accepted),
  );
}

// eslint-disable-next-line typescript/no-unnecessary-type-parameters -- a row comes from this collection's own read or change, and nothing at run time tells one row type from another
export function isRowOf<Row extends object>(value: object): value is Row {
  return Object.keys(value).length > 0;
}

export interface RowKey<Row extends object> {
  readonly keyOf: (row: Row) => string;
  readonly key: string;
}

// @FollowsBlueprint core-parse-untrusted
export function selectAnsweredFields<Row extends object>(
  body: unknown,
  row: object,
  { keyOf, key }: RowKey<Row>,
): Record<string, unknown> {
  const nested: readonly unknown[] = Object.values(body ?? {}).flat();
  const candidates = [body, ...nested];
  const answered = candidates.find(
    (candidate): candidate is object =>
      typeof candidate === 'object' &&
      candidate !== null &&
      isRowOf<Row>(candidate) &&
      keyOf(candidate) === key,
  );
  return Object.fromEntries(
    Object.entries(answered ?? {}).filter(([field]) => Object.hasOwn(row, field)),
  );
}

// @FollowsBlueprint core-parse-untrusted
export function readRefusedChanges(changes: readonly unknown[], memberId: string): RefusedChange[] {
  return changes.flatMap((change) => {
    const refused = refusedChangeSchema.safeParse(change);
    return refused.success && refused.data.memberId === memberId ? [refused.data] : [];
  });
}

type SeenValue = string | number | boolean | object | null;

export type SeenOf<Body> = { readonly [Field in keyof Body]-?: SeenValue };

export type SeenByAuthor<Body> = SeenOf<Body> | 'as-shown';

export type ChangeOf<Body> = Body extends unknown
  ? Omit<Body, 'seen'> & { readonly seen: SeenByAuthor<Omit<Body, 'seen'>> }
  : never;

type OneFieldChange<Body, Field extends keyof Body> = Required<Pick<Body, Field>> &
  Partial<Record<Exclude<keyof Body, Field>, undefined>> & {
    readonly seen: SeenOf<Pick<Body, Field>>;
  };

export type FieldChangeOf<Body> =
  | (Body & { readonly seen: 'as-shown' })
  | { [Field in keyof Body]-?: OneFieldChange<Body, Field> }[keyof Body];

// @FollowsBlueprint core-projection
export function nameWhatAuthorSaw(
  input: object | undefined,
  seen: object | 'as-shown',
): object | undefined {
  return seen === 'as-shown' ? input : { ...input, seen };
}

// @FollowsBlueprint core-projection
export function forgetWhatWasSeen(input: unknown): unknown {
  if (typeof input !== 'object' || input === null || !('seen' in input)) return input;
  const { seen: _seen, ...kept } = input;
  return kept;
}

// @FollowsBlueprint core-projection
export function nameWhatIsSeenNow(
  input: unknown,
  seeNow: ((typed: object) => unknown) | undefined,
): unknown {
  const typed = forgetWhatWasSeen(input);
  const isSeenNamed = seeNow !== undefined && typeof typed === 'object' && typed !== null;
  if (!isSeenNamed) return typed;
  const seenNow = seeNow(typed);
  return seenNow === undefined ? input : { ...typed, seen: seenNow };
}
