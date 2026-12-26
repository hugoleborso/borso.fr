/** @Feature streaks */

import { useLiveQuery } from '@tanstack/react-db';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { readBand } from '../band/band.setup';

export type StreaksView = BandRow<'streaks'>;

// @FollowsBlueprint query-band-read
export function useStreaks() {
  const { collections } = readBand();
  const { data: streaks } = useLiveQuery((query) =>
    query.from({ view: collections.streaks }).findOne(),
  );
  return useBandRead(['streaks'], streaks);
}
