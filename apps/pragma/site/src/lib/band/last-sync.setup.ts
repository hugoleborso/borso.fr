import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import type { QueryClient } from '@tanstack/react-query';
import { createListeners } from '../listeners.utils';
import { subscribeToOnlineStatus } from '../online-status.hook';
import { bandListKey, isListInSync, selectListAnswered } from './band-lists.core';
import { noteLastSync } from './last-sync.adapter';

const news = createListeners<null>();

export const onLastSyncNoted = news.add;

export interface SyncNotes {
  readonly noteStillInSync: () => void;
  readonly isReadSinceReturn: (name: BandCollectionName) => boolean;
  readonly stop: () => void;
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
    return isListInSync(queryClient.getQueryState(bandListKey(name)));
  }

  const stopFollowingNetwork = subscribeToOnlineStatus(() => readSinceReturn.clear());
  const stopFollowingReads = queryClient.getQueryCache().subscribe((event) => {
    const name = selectListAnswered(event);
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
