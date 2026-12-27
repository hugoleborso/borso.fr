/** @Feature members */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import { type BandRow, joinKey } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import type { Identified } from './repeated-creation.core';

export type ListedMember = BandRow<'members'>;
type MemberCreateVariables = Identified<
  Parameters<typeof api.api.members.$post>[0]['json'] & { color: string }
>;
type MemberUpdateVariables = { id: string; seen: SeenByAuthor } & Omit<
  Parameters<(typeof api.api.members)[':id']['$put']>[0]['json'],
  'seen'
>;

export interface MemberInstrumentAssignment {
  readonly memberId: string;
  readonly instrumentIds: readonly string[];
}

// @FollowsBlueprint query-band-read
export function useMembersList() {
  const { collections } = readBand();
  const { data: members } = useLiveQuery((query) =>
    query
      .from({ member: collections.members })
      .orderBy(({ member }) => member.firstName, { stringSort: 'locale' }),
  );
  return useBandRead(
    ['members'],
    useMemo(() => ({ members }), [members]),
  );
}

// @FollowsBlueprint query-band-read
export function useMemberInstruments(memberId: string) {
  const { collections } = readBand();
  const { data: played } = useLiveQuery((query) =>
    query
      .from({ played: collections.memberInstruments })
      .where(({ played: row }) => eq(row.memberId, memberId)),
  );
  return useBandRead(
    ['memberInstruments'],
    useMemo(() => ({ instrumentIds: played.map((row) => row.instrumentId) }), [played]),
    memberId,
  );
}

// @FollowsBlueprint query-band-change
export function useCreateMember() {
  const { members } = readBand().collections;
  return useBandChange((variables: MemberCreateVariables) =>
    changeBand('createMember', () => {
      members.insert({ avatarS3Key: null, phone: null, email: null, ...variables });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateMember() {
  const { members } = readBand().collections;
  return useBandChange(({ id, seen, ...patch }: MemberUpdateVariables) =>
    changeBandRow('updateMember', 'members', id, {
      patch,
      draw: () => {
        members.update(id, (member) => {
          Object.assign(member, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteMember() {
  const { members } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteMember', () => {
      const isListed = members.has(id);
      if (isListed) members.delete(id);
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useAssignMemberInstruments() {
  const { memberInstruments } = readBand().collections;
  return useBandChange((assignment: MemberInstrumentAssignment) =>
    changeBand(
      'assignMemberInstruments',
      () => {
        const { memberId, instrumentIds } = assignment;
        const dropped = memberInstruments.toArray.filter(
          (played) => played.memberId === memberId && !instrumentIds.includes(played.instrumentId),
        );
        const added = instrumentIds.filter((id) => !memberInstruments.has(joinKey(memberId, id)));
        for (const { instrumentId } of dropped) {
          memberInstruments.delete(joinKey(memberId, instrumentId));
        }
        for (const instrumentId of added) memberInstruments.insert({ memberId, instrumentId });
      },
      {
        ...assignment,
        seen: {
          instrumentIdsSeen: memberInstruments.toArray
            .filter((played) => played.memberId === assignment.memberId)
            .map((played) => played.instrumentId),
        },
      },
    ),
  );
}
