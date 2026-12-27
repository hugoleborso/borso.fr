/** @Feature improvements */

import {
  DEFAULT_IMPROVEMENT_KIND,
  DEFAULT_IMPROVEMENT_STATUS,
  rankImprovements,
} from '@domain/improvement.core';
import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import { applyVoteIntent, type VoteIntent } from './improvements.utils';
import type { Identified } from './repeated-creation.core';

export type ImprovementRow = BandRow<'improvements'>;
type ImprovementCreateVariables = Identified<
  Parameters<typeof api.api.improvements.$post>[0]['json']
>;
type ImprovementUpdateVariables = { id: string; seen: SeenByAuthor } & Omit<
  Parameters<(typeof api.api.improvements)[':id']['$put']>[0]['json'],
  'seen'
>;

const NEW_IMPROVEMENT_DEFAULTS = {
  details: '',
  status: DEFAULT_IMPROVEMENT_STATUS,
  kind: DEFAULT_IMPROVEMENT_KIND,
  voteCount: 0,
  votedByViewer: false,
} as const satisfies Partial<ImprovementRow>;

// @FollowsBlueprint query-band-read
export function useImprovementsList() {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query
      .from({ improvement: collections.improvements })
      .orderBy(({ improvement }) => improvement.id),
  );
  return useBandRead(
    ['improvements'],
    useMemo(() => ({ improvements: rankImprovements(rows) }), [rows]),
  );
}

// @FollowsBlueprint query-band-change
export function useCreateImprovement() {
  const { collections, memberId } = readBand();
  return useBandChange((variables: ImprovementCreateVariables) =>
    changeBand('createImprovement', () => {
      collections.improvements.insert({
        ...NEW_IMPROVEMENT_DEFAULTS,
        ...variables,
        authorMemberId: memberId,
        createdAt: new Date().toISOString(),
      });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateImprovement() {
  const { improvements } = readBand().collections;
  return useBandChange(({ id, seen, ...patch }: ImprovementUpdateVariables) =>
    changeBandRow('updateImprovement', 'improvements', id, {
      patch,
      draw: () => {
        improvements.update(id, (improvement) => {
          Object.assign(improvement, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteImprovement() {
  const { improvements } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteImprovement', () => {
      const isListed = improvements.has(id);
      if (isListed) improvements.delete(id);
    }),
  );
}

export interface VoteVariables {
  readonly id: string;
  readonly intent: VoteIntent;
}

// @FollowsBlueprint query-band-change
export function useVoteOnImprovement() {
  const { improvements } = readBand().collections;
  return useBandChange(({ id, intent }: VoteVariables) =>
    changeBandRow('voteOnImprovement', 'improvements', id, {
      patch: {},
      seen: 'as-shown',
      draw: () => {
        improvements.update(id, (improvement) => {
          Object.assign(improvement, applyVoteIntent(improvement, intent));
        });
      },
    }),
  );
}
