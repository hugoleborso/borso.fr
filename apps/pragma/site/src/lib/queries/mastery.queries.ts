/** @Feature mastery */

import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import { type BandRow, joinKey } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, readBand } from '../band/band.setup';

type MasteryDefault = BandRow<'masteryDefaults'>;

// @FollowsBlueprint query-band-read
export function useMasteryDefaults() {
  const { collections } = readBand();
  const { data: defaults } = useLiveQuery((query) =>
    query.from({ score: collections.masteryDefaults }),
  );
  return useBandRead(
    ['masteryDefaults'],
    useMemo(() => ({ defaults }), [defaults]),
  );
}

// @FollowsBlueprint query-band-change
export function useSaveMasteryDefault() {
  const { masteryDefaults } = readBand().collections;
  return useBandChange((saved: MasteryDefault) =>
    changeBand('saveMasteryDefault', () => {
      const key = joinKey(saved.memberId, saved.instrumentId);
      const isScored = masteryDefaults.has(key);
      if (!isScored) {
        masteryDefaults.insert(saved);
        return;
      }
      masteryDefaults.update(key, (kept) => {
        Object.assign(kept, { score: saved.score });
      });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteMasteryDefault() {
  const { masteryDefaults } = readBand().collections;
  return useBandChange(({ memberId, instrumentId }: Omit<MasteryDefault, 'score'>) =>
    changeBand('deleteMasteryDefault', () => {
      const key = joinKey(memberId, instrumentId);
      const isScored = masteryDefaults.has(key);
      if (isScored) masteryDefaults.delete(key);
    }),
  );
}
