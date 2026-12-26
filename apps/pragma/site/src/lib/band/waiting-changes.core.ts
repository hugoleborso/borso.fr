import { z } from 'zod';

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

function parseText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// @FollowsBlueprint core-parse-untrusted
export function readStoredChange(
  text: string,
  knownCollections: ReadonlySet<string>,
): StoredChange | null {
  const stored = storedChangeSchema.safeParse(parseText(text));
  if (!stored.success) return null;
  const isReadable = stored.data.collections.every((name) => knownCollections.has(name));
  return isReadable ? stored.data : null;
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
