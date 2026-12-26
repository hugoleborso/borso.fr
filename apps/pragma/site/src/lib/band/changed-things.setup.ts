import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import type { OpenedCollections } from './band-collections.setup';
import { BAND_LISTS } from './band-lists.setup';
import { type EarlierChange, listNamedKeys } from './earlier-change.core';
import {
  type BandDescription,
  type ChangedThing,
  describeMutations,
  type KeptMutation,
  listThings,
  type MutationToKeep,
  nameSubject,
  nameThing,
} from './refused-changes.core';

export type NamedRow = Pick<ChangedThing, 'collection' | 'key'>;

export interface ThingFinder {
  readonly listThingsBehind: (
    about: NamedRow | undefined,
    mutations: readonly MutationToKeep[],
  ) => readonly ChangedThing[];
  readonly nameLeftRow: (row: NamedRow) => string | null;
  readonly describeEarlierThings: (change: EarlierChange) => readonly ChangedThing[];
}

// @FollowsBlueprint machine-singleton
export function createThingFinder({ rowsByName }: OpenedCollections): ThingFinder {
  const band: BandDescription = {
    findRow: (name, key) => rowsByName.get(name)?.find(key),
    describe: (name) => BAND_LISTS[name],
  };

  function describeThings(subject: KeptMutation): readonly ChangedThing[] {
    const { collection, key, type, original, modified } = subject;
    const row = type === 'delete' ? original : modified;
    const name = nameThing({ collection, key, row: { ...row, ...original } }, band);
    return nameSubject(listThings({ collection, key, row }, band), name);
  }

  return {
    listThingsBehind: (about, mutations) => {
      if (about !== undefined) {
        return listThings({ ...about, row: band.findRow(about.collection, about.key) }, band);
      }
      const [things = []] = describeMutations(mutations).map(describeThings);
      return things;
    },
    nameLeftRow: ({ collection, key }) =>
      nameThing({ collection, key, row: rowsByName.get(collection)?.findLeft(key) }, band),
    describeEarlierThings: (change) =>
      listNamedKeys(change).reduce<readonly ChangedThing[]>((things, key) => {
        const collection = BAND_COLLECTION_NAMES.find((name) => band.findRow(name, key));
        if (collection === undefined) return things;
        return listThings({ collection, key, row: band.findRow(collection, key) }, band, things);
      }, []),
  };
}
