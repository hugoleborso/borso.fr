/** @Feature sessions */

import { useBandChange } from '../band/band-change.hook';
import type { BandChange } from '../band/change-waiter.utils';
import { readKeptRefusals } from '../failure-notice.core';
import { letRefusalBeTold } from '../kept-refusal.store';
import {
  planPracticeSetlist,
  type SavePracticeSongsVariables,
  selectErrors,
} from './practice-setlist.core';
import { addSetlistEntries, removeSetlistEntry } from './setlist-entries.queries';
import { createSetlist, unlinkSetlist } from './setlists.queries';

async function whenEachIsAnswered(changes: readonly BandChange[]): Promise<void> {
  const errors = selectErrors(await Promise.allSettled(changes.map(({ answered }) => answered)));
  const [first, ...others] = errors;
  for (const key of readKeptRefusals(others)) letRefusalBeTold(key);
  if (first !== undefined) throw first;
}

// @FollowsBlueprint query-band-change
function savePracticeSongs(variables: SavePracticeSongsVariables): BandChange {
  const { plan, practiceId } = variables;
  const { newSetlists, songs } = planPracticeSetlist(variables);
  const changes = [
    ...newSetlists.map(createSetlist),
    ...songs.map(addSetlistEntries),
    ...plan.removedEntries.map(removeSetlistEntry),
    ...plan.unlinkedSetlistIds.map((setlistId) =>
      unlinkSetlist({ setlistId, sessionId: practiceId }),
    ),
  ];
  return {
    kept: Promise.all(changes.map(({ kept }) => kept)).then((each) => each.every(Boolean)),
    answered: whenEachIsAnswered(changes),
  };
}

export function useSavePracticeSongs() {
  return useBandChange(savePracticeSongs, { content: ['setlistName'] });
}
