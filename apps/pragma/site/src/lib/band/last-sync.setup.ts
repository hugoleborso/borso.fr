import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { readBandListName } from './band-lists.core';
import { noteLastSync } from './last-sync.adapter';

function readQueryKey({ queryKey }: { readonly queryKey: QueryKey }): QueryKey {
  return queryKey;
}

// @FollowsBlueprint machine-singleton
export function noteEachWholeRead(queryClient: QueryClient, memberId: string): () => void {
  const readSinceOpening = new Set<BandCollectionName>();
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (event.action.manual === true) return;
    const name = readBandListName(readQueryKey(event.query));
    if (name === null) return;
    readSinceOpening.add(name);
    const isEveryListRead = readSinceOpening.size === BAND_COLLECTION_NAMES.length;
    if (isEveryListRead) noteLastSync(memberId, new Date());
  });
}
