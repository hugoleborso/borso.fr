import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import type { SeenValues } from '@borso/shared/persistence/database/seen-change';

import type { WriteActor } from '../notifications/notifications.service';
import { countSongsBefore, placeBreakAfter, type SetlistItem } from '@domain/setlist-order.core';
import {
  deleteBreakWithin,
  findBreakWithin,
  insertBreakWithin,
  listAllBreaks,
  listBreaks,
  type SetlistBreakRow,
  updateBreakLabel,
} from './setlist-break.repository';
import { listAllEntries, listEntries } from './setlist-entry.repository';
import {
  compactItemsWithin,
  listItemsWithin,
  writeItemOrderWithin,
} from './setlist-position.service';
import { didClaimSetlistWithin, runInOneSetlistTransaction } from './setlists.repository';
import type { setlistBreakCreateSchema } from './setlists.schema';
import { notifySetlistChangedById } from './setlists.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type BreakCreateInput = z.infer<typeof setlistBreakCreateSchema>;

export interface SetlistBreakView extends SetlistBreakRow {
  readonly songsBefore: number;
}

export async function getBreaks(setlistId: string): Promise<SetlistBreakView[]> {
  const [entries, breaks] = await Promise.all([listEntries(setlistId), listBreaks(setlistId)]);
  addWideEventFields({ 'setlist.id': setlistId, 'setlist.breaks': breaks.length });
  return countSongsBefore(entries, breaks);
}

// @FollowsBlueprint service-read-model
export async function getAllBreaks(): Promise<SetlistBreakView[]> {
  const [entries, breaks] = await Promise.all([listAllEntries(), listAllBreaks()]);
  addWideEventFields({ 'setlist.breaks': breaks.length });
  return countSongsBefore(entries, breaks);
}

export type InsertBreakOutcome =
  | { kind: 'ok'; setlistBreak: SetlistBreakRow; breaks: SetlistBreakView[] }
  | { kind: 'not-found' }
  | { kind: 'entry-not-found' }
  | { kind: 'id-taken' };

// @FollowsBlueprint service-crud-update
export async function insertBreak(
  setlistId: string,
  input: BreakCreateInput,
  actor: WriteActor,
): Promise<InsertBreakOutcome> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist_entry.id': input.afterEntryId });
  const { outcome, isNewBreak } = await runInOneSetlistTransaction(
    async (executor): Promise<{ outcome: InsertBreakOutcome; isNewBreak: boolean }> => {
      const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
      if (!isSetlistClaimed) return { outcome: { kind: 'not-found' }, isNewBreak: false };
      const breakId = input.id ?? randomUUID();
      const known = await findBreakWithin(executor, breakId);
      if (known !== null) {
        const isOfThisSetlist = known.setlistId === setlistId;
        return {
          outcome: isOfThisSetlist
            ? { kind: 'ok', setlistBreak: known, breaks: [] }
            : { kind: 'id-taken' },
          isNewBreak: false,
        };
      }
      const runningOrder = await listItemsWithin(executor, setlistId);
      const itemIds = runningOrder.map((item) => item.id);
      const orderedIds = placeBreakAfter(itemIds, input.afterEntryId, breakId);
      if (orderedIds === null) return { outcome: { kind: 'entry-not-found' }, isNewBreak: false };
      const setlistBreak = await insertBreakWithin(executor, {
        id: breakId,
        setlistId,
        position: orderedIds.indexOf(breakId),
        label: input.label,
      });
      const placed: SetlistItem = { id: breakId, kind: 'break', position: setlistBreak.position };
      await writeItemOrderWithin(executor, [...runningOrder, placed], orderedIds);
      addWideEventFields({ 'setlist_break.id': breakId });
      return { outcome: { kind: 'ok', setlistBreak, breaks: [] }, isNewBreak: true };
    },
  );
  if (outcome.kind !== 'ok') return outcome;
  if (isNewBreak) await notifySetlistChangedById(setlistId, actor);
  return { ...outcome, breaks: await getBreaks(setlistId) };
}

// @FollowsBlueprint service-crud-update
export async function renameBreak(
  setlistId: string,
  breakId: string,
  rename: { readonly label: string; readonly seen?: SeenValues | undefined },
  actor: WriteActor,
): Promise<
  { kind: 'ok'; setlistBreak: SetlistBreakRow; breaks: SetlistBreakView[] } | { kind: 'not-found' }
> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist_break.id': breakId });
  const setlistBreak = await updateBreakLabel(setlistId, breakId, rename);
  if (setlistBreak === null) return { kind: 'not-found' };
  await notifySetlistChangedById(setlistId, actor);
  return { kind: 'ok', setlistBreak, breaks: await getBreaks(setlistId) };
}

export async function removeBreakAndCompact(
  setlistId: string,
  breakId: string,
  actor: WriteActor,
): Promise<{ kind: 'deleted'; breaks: SetlistBreakView[] } | { kind: 'not-found' }> {
  addWideEventFields({ 'setlist.id': setlistId, 'setlist_break.id': breakId });
  const outcome = await runInOneSetlistTransaction(async (executor): Promise<DeletionOutcome> => {
    const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);
    if (!isSetlistClaimed) return 'not-found';
    const deletion = await deleteBreakWithin(executor, setlistId, breakId);
    await compactItemsWithin(executor, setlistId);
    return deletion;
  });
  if (outcome === 'not-found') return { kind: 'not-found' };
  await notifySetlistChangedById(setlistId, actor);
  return { kind: 'deleted', breaks: await getBreaks(setlistId) };
}
