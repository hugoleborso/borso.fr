import { type QueryClient, replaceEqualDeep } from '@tanstack/react-query';
import { createListeners } from '../listeners.utils';
import type { OpenedCollections } from './band-collections.setup';
import { isBandListRead, WITH_ROWS_HELD_BEFORE } from './band-lists.core';
import type { BandChangeRequests } from './change-runner.setup';
import { selectDeletedThing } from './deleted-things.core';
import { HANDED_OVER } from './earlier-change.core';
import { HANDED_OVER_REQUEST } from './earlier-request.setup';
import type { RefusedChanges } from './refused-changes.setup';
import {
  describeToldRefusal,
  findDeletion,
  sortTold,
  type ToldRefusal,
} from './told-refusals.core';

const NONE: readonly ToldRefusal[] = [];
const news = createListeners<readonly ToldRefusal[]>();
const told = { refusals: NONE };

export const onBandRefusalsChange = news.add;

export function readBandRefusals(): readonly ToldRefusal[] {
  return told.refusals;
}

function tell(refusals: readonly ToldRefusal[]): void {
  told.refusals = refusals;
  news.emit(refusals);
}

export interface TellingSettings {
  readonly queryClient: QueryClient;
  readonly refusals: RefusedChanges;
  readonly memberId: string;
  readonly requests: BandChangeRequests;
  readonly rowsByName: OpenedCollections['rowsByName'];
}

export interface Telling {
  readonly noteShown: (key: string) => void;
  readonly dismiss: (key: string) => void;
  readonly stop: () => void;
}

// @FollowsBlueprint external-store-module
export function followBandRefusals(settings: TellingSettings): Telling {
  const { queryClient, refusals, memberId, rowsByName } = settings;
  const requests: BandChangeRequests = {
    ...settings.requests,
    [HANDED_OVER]: HANDED_OVER_REQUEST,
  };
  const shownDeletions = new Map<string, ToldRefusal>();

  const read = (): void => {
    const listed = refusals.listOf(memberId);
    const waiting = listed
      .filter(({ key }) => !shownDeletions.has(key))
      .map((refused) =>
        describeToldRefusal(refused, {
          written: requests[refused.request]?.written,
          deletedThing: selectDeletedThing(
            refused,
            listed,
            ({ collection, key }) => rowsByName.get(collection)?.presenceOf(key) ?? 'unknown',
          ),
        }),
      );
    const before = told.refusals;
    const next = sortTold([...shownDeletions.values(), ...waiting]);
    const current = replaceEqualDeep(before, next);
    const isNews = current !== before;
    if (isNews) tell(current);
  };

  const following = refusals.collection.subscribeChanges(read, WITH_ROWS_HELD_BEFORE);
  const stopReading = queryClient.getQueryCache().subscribe((event) => {
    const hasRefusals = refusals.collection.size > 0;
    const isWorthReading = isBandListRead(event) && hasRefusals;
    if (isWorthReading) read();
  });
  read();

  return {
    noteShown: (key) => {
      const shown = findDeletion(told.refusals, key);
      if (shown === null) return;
      shownDeletions.set(key, shown);
      refusals.drop(key);
    },
    dismiss: (key) => {
      shownDeletions.delete(key);
      refusals.drop(key);
      read();
    },
    stop: () => {
      following.unsubscribe();
      stopReading();
      tell(NONE);
    },
  };
}
