/** @Feature setlist-voting */

import { isSameOrder } from '@domain/setlist-order.core';
import type { ParseKeys } from 'i18next';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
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

const CLEARED_VALUES: ReadonlySet<unknown> = new Set([null, '']);

function nameItem({ songId, label }: ItemSeen, songsById: SongTitles): string {
  if (typeof songId === 'string') return findKnown(songsById, songId)?.title ?? '';
  return String(label);
}

// @FollowsBlueprint core-view-projection
export function listChangesSince(
  refused: readonly ItemSeen[],
  held: readonly ItemSeen[],
  songsById: SongTitles,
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
      .filter(([field]) => field in changed && !CLEARED_VALUES.has(item[field]))
      .map(([, key]) => ({ title: nameItem(item, songsById), key }));
  });
  const isOrderKept = isSameOrder(
    refused.map(({ id }) => id).filter((id) => heldIds.has(id)),
    stillThere.map(({ item }) => item.id),
  );
  return isOrderKept ? changes : [...changes, ORDER_CHANGE];
}

export interface VoteClosingFacts<Song> {
  readonly keptSongIds: readonly string[];
  readonly addableSongs: readonly Song[];
  readonly targetSongCount: number;
  readonly isClosing: boolean;
}

export interface VoteClosingView<Song> {
  readonly leftOutSongs: readonly Song[];
  readonly isOverTarget: boolean;
  readonly isCloseDisabled: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeVoteClosing<Song extends { readonly id: string }>(
  facts: VoteClosingFacts<Song>,
): VoteClosingView<Song> {
  const { keptSongIds, addableSongs, targetSongCount, isClosing } = facts;
  return {
    leftOutSongs: addableSongs.filter((song) => !keptSongIds.includes(song.id)),
    isOverTarget: keptSongIds.length > targetSongCount,
    isCloseDisabled: isSubmitDisabled(keptSongIds.length > 0, isClosing),
  };
}
