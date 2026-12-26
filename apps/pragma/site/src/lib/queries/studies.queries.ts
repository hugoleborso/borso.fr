/** @Feature studies */

import { useLiveQuery } from '@tanstack/react-db';
import { useBandRead } from '../band/band-read.hook';
import { readBand } from '../band/band.setup';

// @FollowsBlueprint query-band-read
export function useStudiesOverview() {
  const { collections } = readBand();
  const { data: overview } = useLiveQuery((query) =>
    query.from({ overview: collections.studies }).findOne(),
  );
  return useBandRead(['studies'], overview);
}
