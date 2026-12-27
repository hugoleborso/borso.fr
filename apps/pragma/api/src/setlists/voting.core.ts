import { isSameOrder, mergeSetlistItems, ORDER_PART } from '@domain/setlist-order.core';
import { resolveSetlistStatus } from '@domain/setlist-vote.core';
import {
  listConflictingFields,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { PLAIN_ENTRY } from './setlist-entry.core';

export type ScoreWriteIntent = 'remove' | 'store';

// @FollowsBlueprint core-decision
export function selectScoreWriteIntent(points: number): ScoreWriteIntent {
  return points === 0 ? 'remove' : 'store';
}

export type WriteOutcome = 'written' | 'missing';

export function selectWriteOutcome(updatedRowCount: number): WriteOutcome {
  return updatedRowCount === 0 ? 'missing' : 'written';
}

// @FollowsBlueprint core-projection
export function readVoteSettingsSeen(seen: SeenValues | undefined): SeenValues | undefined {
  return seen?.status === null ? { ...seen, status: resolveSetlistStatus(seen.status) } : seen;
}

export function selectLastScoredAt(
  votesOfMember: readonly { readonly updatedAt?: Date }[],
): string | null {
  const stamps = votesOfMember
    .map((vote) => vote.updatedAt)
    .filter((stamp): stamp is Date => stamp !== undefined);
  if (stamps.length === 0) return null;
  const latest = Math.max(...stamps.map((stamp) => stamp.getTime()));
  return new Date(latest).toISOString();
}

interface ItemSeen {
  readonly id: string;
}

interface StoredItem {
  readonly id: string;
  readonly position: number;
}

export interface RemovedItems {
  readonly entries: readonly StoredItem[];
  readonly breaks: readonly StoredItem[];
}

const LEFT_BY_A_CLOSE = { ...PLAIN_ENTRY, songId: null, label: '' } as const;

// @FollowsBlueprint core-decision
export function listClosingConflicts(
  itemsSeen: readonly ItemSeen[] | undefined,
  { entries, breaks }: RemovedItems,
): string[] {
  if (itemsSeen === undefined) return [];
  const removedById = new Map([...entries, ...breaks].map((item) => [item.id, item]));
  const stillThere = itemsSeen.flatMap((seen) => {
    const stored = removedById.get(seen.id);
    return stored === undefined ? [] : [{ seen, stored }];
  });
  const changedFields = stillThere.flatMap(({ seen, stored }) =>
    listConflictingFields({ ...seen }, LEFT_BY_A_CLOSE, stored),
  );
  const isOrderSeen = isSameOrder(
    stillThere.map(({ seen }) => seen.id),
    mergeSetlistItems(entries, breaks).map(({ id }) => id),
  );
  return [...new Set([...changedFields, ...(isOrderSeen ? [] : [ORDER_PART])])];
}
