export const PLAIN_ENTRY = {
  energy: null,
  lineupOverride: null,
  keyOverride: null,
  capo: null,
  notes: '',
} as const;

interface EntryOfSetlist {
  readonly id: string;
  readonly setlistId: string;
}

interface GivenEntry {
  readonly id?: string | undefined;
}

export type PlannedEntry<Known, Given> =
  | { readonly known: Known }
  | { readonly known: null; readonly inserted: Given; readonly position: number };

// @FollowsBlueprint core-decision
export function planAppend<Known extends EntryOfSetlist, Given extends GivenEntry>(
  setlistId: string,
  givenEntries: readonly Given[],
  knownEntries: readonly Known[],
  firstPosition: number,
): PlannedEntry<Known, Given>[] | null {
  if (knownEntries.some((entry) => entry.setlistId !== setlistId)) return null;
  const knownById = new Map<string | undefined, Known>(
    knownEntries.map((entry) => [entry.id, entry]),
  );
  let position = firstPosition;
  return givenEntries.map((given) => {
    const known = knownById.get(given.id);
    if (known !== undefined) return { known };
    const planned = { known: null, inserted: given, position };
    position += 1;
    return planned;
  });
}

export function hasInsertion(planned: readonly { readonly known: unknown }[]): boolean {
  return planned.some((entry) => entry.known === null);
}
