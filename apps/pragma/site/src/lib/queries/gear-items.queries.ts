/** @Feature sessions */

import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { UNPLACED_GEAR } from '@domain/stage-plot.core';
import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRow } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import {
  buildGearCopies,
  type GearCopySource,
  selectCopySource,
  selectNextGearPosition,
} from './gear-items.utils';

export type GearItemRecord = BandRow<'gearItems'>;

export interface GearChecklist {
  readonly items: readonly GearItemRecord[];
  readonly copySource: GearCopySource | null;
}

export interface GearItemCreation {
  readonly sessionId: string;
  readonly id: string;
  readonly label: string;
  readonly status: GearItemRecord['status'];
  readonly memberId: string | null;
  readonly stageObject: GearItemRecord['stageObject'];
}

export type GearItemChange = {
  readonly sessionId: string;
  readonly id: string;
  readonly seen: SeenByAuthor;
} & Partial<Pick<GearItemRecord, 'label' | 'status' | 'memberId' | 'isInstalled' | 'stageObject'>>;

function buildChecklist(
  concert: BandRow<'sessions'> | undefined,
  sessions: readonly BandRow<'sessions'>[],
  gear: readonly GearItemRecord[],
): GearChecklist | undefined {
  if (concert?.kind !== CONCERT_KIND) return undefined;
  return {
    items: gear.filter((item) => item.sessionId === concert.id),
    copySource: selectCopySource(sessions, gear, concert),
  };
}

// @FollowsBlueprint query-band-read
export function useGearChecklist(sessionId: string) {
  const { collections } = readBand();
  const { data: gear } = useLiveQuery((query) =>
    query
      .from({ item: collections.gearItems })
      .orderBy(({ item }) => item.position)
      .orderBy(({ item }) => item.label)
      .orderBy(({ item }) => item.id),
  );
  const { data: sessions } = useLiveQuery((query) => query.from({ session: collections.sessions }));
  const { data: concert } = useLiveQuery((query) =>
    query
      .from({ session: collections.sessions })
      .where(({ session }) => eq(session.id, sessionId))
      .findOne(),
  );
  return useBandRow(
    ['gearItems', 'sessions'],
    useMemo(() => buildChecklist(concert, sessions, gear), [concert, sessions, gear]),
    { page: { collection: 'sessions', key: sessionId }, ownerId: sessionId },
  );
}

// @FollowsBlueprint query-band-change
export function useCreateGearItem() {
  const { gearItems } = readBand().collections;
  return useBandChange((item: GearItemCreation) =>
    changeBand('createGearItem', () => {
      const position = selectNextGearPosition(gearItems.toArray, item.sessionId);
      gearItems.insert({ ...UNPLACED_GEAR, ...item, position });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateGearItem() {
  const { gearItems } = readBand().collections;
  return useBandChange(({ sessionId: _sessionId, id, seen, ...patch }: GearItemChange) =>
    changeBandRow('updateGearItem', 'gearItems', id, {
      patch,
      draw: () => {
        gearItems.update(id, (item) => {
          Object.assign(item, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteGearItem() {
  const { gearItems } = readBand().collections;
  return useBandChange(({ id }: { readonly sessionId: string; readonly id: string }) =>
    changeBand('deleteGearItem', () => {
      const isListed = gearItems.has(id);
      if (isListed) gearItems.delete(id);
    }),
  );
}

interface GearCopy {
  readonly sessionId: string;
  readonly fromSessionId: string;
}

// @FollowsBlueprint query-band-change
export function useCopyGearItems() {
  const { gearItems, members } = readBand().collections;
  return useBandChange(({ sessionId, fromSessionId }: GearCopy) => {
    const memberIds = new Set(members.toArray.map((member) => member.id));
    const copies = buildGearCopies(gearItems.toArray, { fromSessionId, sessionId, memberIds });
    return changeBand(
      'copyGearItems',
      () => {
        for (const { copy } of copies) gearItems.insert(copy);
      },
      { fromSessionId, copies: copies.map(({ itemId, copy }) => ({ itemId, id: copy.id })) },
    );
  });
}
