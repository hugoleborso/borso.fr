/** @Feature inspirations */

import { countSketchesByInspiration } from '@domain/inspiration.core';
import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import { listInspirationUses } from './sketches.utils';

export type InspirationRecord = BandRow<'inspirations'>;
export type InspirationFieldsShape = Omit<
  Parameters<typeof api.api.inspirations.$post>[0]['json'],
  'id'
>;

export interface InspirationAuthor {
  readonly memberId: string;
  readonly firstName: string;
}

export interface InspirationCreation {
  readonly id: string;
  readonly fields: InspirationFieldsShape;
  readonly author: InspirationAuthor | null;
}

export interface InspirationEdit {
  readonly id: string;
  readonly changes: Partial<InspirationFieldsShape>;
  readonly seen: SeenByAuthor<InspirationFieldsShape>;
}

function useSketchCounts(): ReadonlyMap<string, number> | undefined {
  const { collections } = readBand();
  const { data: lanes } = useLiveQuery((query) => query.from({ lane: collections.sketchLanes }));
  const { data: clips } = useLiveQuery((query) => query.from({ clip: collections.sketchClips }));
  const counts = useMemo(
    () => countSketchesByInspiration(listInspirationUses(lanes, clips)),
    [lanes, clips],
  );
  return useBandRead(['sketchLanes', 'sketchClips'], counts).data;
}

// @FollowsBlueprint query-band-read
export function useInspirationsList() {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query
      .from({ inspiration: collections.inspirations })
      .orderBy(({ inspiration }) => inspiration.createdAt, 'desc')
      .orderBy(({ inspiration }) => inspiration.id, 'desc'),
  );
  const sketchCounts = useSketchCounts();
  return useBandRead(
    ['inspirations'],
    useMemo(() => {
      if (sketchCounts === undefined) return { inspirations: rows };
      return {
        inspirations: rows.map((row) => ({ ...row, sketchCount: sketchCounts.get(row.id) ?? 0 })),
      };
    }, [rows, sketchCounts]),
  );
}

// @FollowsBlueprint query-band-change
export function useCreateInspiration() {
  const { inspirations } = readBand().collections;
  return useBandChange(({ id, fields, author }: InspirationCreation) =>
    changeBand('createInspiration', () => {
      inspirations.insert({
        ...fields,
        id,
        authorMemberId: author?.memberId ?? null,
        authorName: author?.firstName ?? null,
        createdAt: new Date().toISOString(),
        sketchCount: 0,
      });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateInspiration() {
  const { inspirations } = readBand().collections;
  return useBandChange(({ id, changes, seen }: InspirationEdit) =>
    changeBandRow('updateInspiration', 'inspirations', id, {
      patch: changes,
      draw: () => {
        inspirations.update(id, (inspiration) => {
          Object.assign(inspiration, changes);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteInspiration() {
  const { inspirations } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteInspiration', () => {
      const isListed = inspirations.has(id);
      if (isListed) inspirations.delete(id);
    }),
  );
}
