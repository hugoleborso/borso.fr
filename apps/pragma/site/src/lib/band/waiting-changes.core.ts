import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import { z } from 'zod';
import { fillFieldsAddedSince } from './band-lists.core';

const LATE_AFTER_MS = 2_000;
const TIMER_IMPRECISION_MS = 100;

export const LATE_CHECK_AFTER_MS = LATE_AFTER_MS + TIMER_IMPRECISION_MS;

const storedChangeSchema = z
  .object({
    id: z.string(),
    metadata: z.object({ madeAt: z.number() }),
    mutations: z.array(z.object({ collectionId: z.string() })),
  })
  .transform(({ id, metadata, mutations }) => ({
    id,
    madeAt: metadata.madeAt,
    collections: mutations.map(({ collectionId }) => collectionId),
  }));

export type StoredChange = Readonly<z.infer<typeof storedChangeSchema>>;

// @FollowsBlueprint core-parse-untrusted
export function readStoredChange(
  text: string,
  knownCollections: ReadonlySet<string>,
): StoredChange | null {
  const stored = parseStoredRecord(text, storedChangeSchema);
  if (stored === null) return null;
  const isReadable = stored.collections.every((name) => knownCollections.has(name));
  return isReadable ? stored : null;
}

const filledChangeSchema = z.looseObject({
  mutations: z.array(z.looseObject({ collectionId: z.string(), modified: z.looseObject({}) })),
});

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function fillStoredChange(text: string): string {
  const stored = parseStoredRecord(text, filledChangeSchema);
  if (stored === null) return text;
  const mutations = stored.mutations.map((mutation) => {
    const modified = fillFieldsAddedSince(mutation.collectionId, mutation.modified);
    return modified === mutation.modified ? mutation : { ...mutation, modified };
  });
  const isComplete = mutations.every((mutation, index) => mutation === stored.mutations[index]);
  return isComplete ? text : JSON.stringify({ ...stored, mutations });
}

export interface CutWake {
  readonly wasCut: boolean;
  readonly nextWakeAt: number;
}

// @FollowsBlueprint core-decision
export function isWakeDue({ wasCut, nextWakeAt }: CutWake, now: number): boolean {
  return wasCut && now >= nextWakeAt;
}

export function isAnyStillWaiting(
  ids: readonly string[],
  ...waiting: readonly ReadonlyMap<string, number>[]
): boolean {
  return ids.some((id) => waiting.some((madeAtById) => madeAtById.has(id)));
}

export interface WaitingMoment {
  readonly isOnline: boolean;
  readonly now: number;
}

// @FollowsBlueprint core-projection
export function countWaiting(
  madeAtById: ReadonlyMap<string, number>,
  { isOnline, now }: WaitingMoment,
): number {
  return [...madeAtById.values()].filter((madeAt) => !isOnline || now - madeAt >= LATE_AFTER_MS)
    .length;
}

export function isMadeAfter(number: number, lastBefore: number): boolean {
  return number > lastBefore;
}
