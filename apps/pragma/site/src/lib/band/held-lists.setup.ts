import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import type { QueryClient } from '@tanstack/react-query';
import { type BandAlert, selectLostLists } from './band-alert.core';
import { bandListKey, type KeptList } from './band-lists.core';
import { onBandRowsSaved } from './band-rows.adapter';
import { noteHeldLists, readHeldLists } from './held-lists.adapter';

function listHeldNow(queryClient: QueryClient): BandCollectionName[] {
  return BAND_COLLECTION_NAMES.filter((name) => {
    const list = queryClient.getQueryData<KeptList<unknown>>(bandListKey(name));
    return list !== undefined && list.rows.length > 0;
  });
}

// @FollowsBlueprint machine-singleton
export function watchHeldLists(
  queryClient: QueryClient,
  alert: (alert: BandAlert) => void,
): () => void {
  const heldNow = listHeldNow(queryClient);
  const collections = selectLostLists(readHeldLists(), heldNow);
  if (collections.length > 0) {
    alert({ kind: 'opened-empty', collections });
    noteHeldLists(heldNow);
  }
  return onBandRowsSaved(() => noteHeldLists(listHeldNow(queryClient)));
}
