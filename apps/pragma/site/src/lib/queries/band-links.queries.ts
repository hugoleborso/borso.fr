/** @Feature band */

import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, readBand } from '../band/band.setup';

export type BandLinkRecord = BandRow<'bandLinks'>;

export interface BandLinkCreation {
  readonly id: string;
  readonly label: string;
  readonly url: string;
}

// @FollowsBlueprint query-band-read
export function useBandLinks() {
  const { collections } = readBand();
  const { data: bandLinks } = useLiveQuery((query) =>
    query
      .from({ bandLink: collections.bandLinks })
      .orderBy(({ bandLink }) => bandLink.createdAt)
      .orderBy(({ bandLink }) => bandLink.id),
  );
  return useBandRead(
    ['bandLinks'],
    useMemo(() => ({ bandLinks }), [bandLinks]),
  );
}

// @FollowsBlueprint query-band-change
export function useAddBandLink() {
  const { bandLinks } = readBand().collections;
  return useBandChange((bandLink: BandLinkCreation) =>
    changeBand('addBandLink', () => {
      bandLinks.insert({ ...bandLink, createdAt: new Date().toISOString() });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteBandLink() {
  const { bandLinks } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteBandLink', () => {
      const isListed = bandLinks.has(id);
      if (isListed) bandLinks.delete(id);
    }),
  );
}
