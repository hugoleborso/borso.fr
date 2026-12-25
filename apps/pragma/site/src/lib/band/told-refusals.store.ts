import { createListeners } from '../listeners.utils';
import type { BandChangeRequests } from './change-runner.setup';
import { HANDED_OVER } from './earlier-change.core';
import { HANDED_OVER_REQUEST } from './earlier-request.setup';
import type { RefusedChanges } from './refused-changes.setup';
import { describeToldRefusal, type ToldRefusal } from './told-refusals.core';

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

// @FollowsBlueprint external-store-module
export function followBandRefusals(
  refusals: RefusedChanges,
  memberId: string,
  requests: BandChangeRequests,
): () => void {
  const known: BandChangeRequests = { ...requests, [HANDED_OVER]: HANDED_OVER_REQUEST };
  const read = (): void =>
    tell(
      refusals
        .listOf(memberId)
        .map((refused) => describeToldRefusal(refused, known[refused.request]?.written)),
    );
  const following = refusals.collection.subscribeChanges(read);
  read();
  return () => {
    following.unsubscribe();
    tell(NONE);
  };
}
