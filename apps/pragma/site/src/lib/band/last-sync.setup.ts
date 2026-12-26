import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { createListeners } from '../listeners.utils';
import { subscribeToOnlineStatus } from '../online-status.hook';
import { bandListKey, readBandListName } from './band-lists.core';
import { noteLastSync } from './last-sync.adapter';

const news = createListeners<null>();

export const onLastSyncNoted = news.add;

export interface SyncNotes {
  readonly noteStillInSync: () => void;
  readonly isReadSinceReturn: (name: BandCollectionName) => boolean;
  readonly stop: () => void;
}

function readQueryKey({ queryKey }: { readonly queryKey: QueryKey }): QueryKey {
  return queryKey;
}

// @FollowsBlueprint machine-singleton
export function noteEachSync(queryClient: QueryClient, memberId: string): SyncNotes {
  const readSinceOpening = new Set<BandCollectionName>();
  const readSinceReturn = new Set<BandCollectionName>();

  function noteNow(): void {
    const isEveryListRead = readSinceOpening.size === BAND_COLLECTION_NAMES.length;
    if (!isEveryListRead) return;
    noteLastSync(memberId, new Date());
    news.emit(null);
  }

  function isUpToDate(name: BandCollectionName): boolean {
    const state = queryClient.getQueryState(bandListKey(name));
    return state?.status === 'success' && !state.isInvalidated;
  }

  const stopFollowingNetwork = subscribeToOnlineStatus(() => readSinceReturn.clear());
  const stopFollowingReads = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (event.action.manual === true) return;
    const name = readBandListName(readQueryKey(event.query));
    if (name === null) return;
    readSinceOpening.add(name);
    readSinceReturn.add(name);
    noteNow();
  });

  return {
    noteStillInSync: () => {
      const isInSync = BAND_COLLECTION_NAMES.every(isUpToDate);
      if (isInSync) noteNow();
    },
    isReadSinceReturn: (name) => readSinceReturn.has(name),
    stop: () => {
      stopFollowingNetwork();
      stopFollowingReads();
    },
  };
}
