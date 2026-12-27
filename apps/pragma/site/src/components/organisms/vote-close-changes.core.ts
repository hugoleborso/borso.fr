/** @Feature setlist-voting */

import { isSameOrder } from '@domain/setlist-order.core';
import type { ParseKeys } from 'i18next';
import { selectTypedFields } from '../../lib/form-values.utils';
import { findKnown, type RowsById } from '../../lib/found-row.utils';
import type { ItemSeen } from '../../lib/queries/setlists.utils';

const CHANGE_KEY_BY_FIELD = {
  songId: 'voting.changedSince.song',
  energy: 'voting.changedSince.energy',
  keyOverride: 'voting.changedSince.key',
  capo: 'voting.changedSince.capo',
  notes: 'voting.changedSince.note',
  lineupOverride: 'voting.changedSince.lineup',
  label: 'voting.changedSince.name',
} as const satisfies Readonly<Record<string, ParseKeys>>;

const ORDER_CHANGE = { title: '', key: 'voting.changedSince.order' } as const;

export interface ChangeSince {
  readonly title: string;
  readonly key: ParseKeys;
}

type SongTitles = RowsById<{ readonly id: string; readonly title: string }>;

function nameItem(
  { songId, label }: ItemSeen,
  songsById: SongTitles,
  unnamedBreakTitle: string,
): string {
  if (typeof songId === 'string') return findKnown(songsById, songId)?.title ?? '';
  return String(label) || unnamedBreakTitle;
}

// @FollowsBlueprint core-view-projection
export function listChangesSince(
  refused: readonly ItemSeen[],
  held: readonly ItemSeen[],
  songsById: SongTitles,
  unnamedBreakTitle: string,
): ChangeSince[] {
  const refusedById = new Map(refused.map((item) => [item.id, item]));
  const heldIds = new Set(held.map(({ id }) => id));
  const stillThere = held.flatMap((item) => {
    const seen = refusedById.get(item.id);
    return seen === undefined ? [] : [{ item, seen }];
  });
  const changes: ChangeSince[] = stillThere.flatMap(({ item, seen }) => {
    const changed = selectTypedFields(item, seen);
    return Object.entries(CHANGE_KEY_BY_FIELD)
      .filter(([field]) => field in changed)
      .map(([, key]) => ({ title: nameItem(item, songsById, unnamedBreakTitle), key }));
  });
  const isOrderKept = isSameOrder(
    refused.map(({ id }) => id).filter((id) => heldIds.has(id)),
    stillThere.map(({ item }) => item.id),
  );
  return isOrderKept ? changes : [...changes, ORDER_CHANGE];
}
