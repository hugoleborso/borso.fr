import type { BandCollectionName } from '@domain/read-group.core';
import { mergeSetlistItems } from '@domain/setlist-order.core';
import { z } from 'zod';
import { api } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { nameWhatWasSeen, readSubject } from './change-request-body.core';
import { describeItemsSeen } from './setlists.utils';

const linkedSessionInput = z.object({ sessionId: z.string() });
const restoredEntryInput = z.object({
  id: z.string(),
  songId: z.string(),
  energy: z.number().nullable(),
  keyOverride: z.string().nullable(),
  capo: z.number().nullable(),
  notes: z.string(),
  lineupOverride: z.record(z.string(), z.array(z.string())).nullable(),
  precedingIds: z.array(z.string()),
});
const setlistOrderInput = z.object({
  setlistId: z.string(),
  entryIds: z.array(z.string()),
  seen: z.object({ entryIdsSeen: z.array(z.string()) }).optional(),
});
const insertedBreakInput = z.object({ afterEntryId: z.string() });
const closedVoteInput = z.object({
  songIds: z.array(z.string()),
  entryIds: z.array(z.string()),
  seen: z.object({ itemsSeen: z.array(z.looseObject({ id: z.string() })) }).optional(),
});

const RUNNING_ORDER = [
  'setlistEntries',
  'setlistBreaks',
] as const satisfies readonly BandCollectionName[];

// @FollowsBlueprint query-band-change
export const SETLIST_CHANGE_REQUESTS = {
  createSetlist: {
    written: 'setlists',
    movesMoreRowsOf: ['setlists'],
    send: async (change) => {
      const { id, name, sessionIds } = readSubject(change, 'setlists').row;
      return await api.api.setlists.$post(
        { json: { id, name, sessionId: sessionIds[0] ?? null } },
        change.options,
      );
    },
  },
  renameSetlist: {
    written: 'setlists',
    send: async (change) => {
      const sent = readSubject(change, 'setlists');
      return await api.api.setlists[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, { name: sent.row.name }) },
        change.options,
      );
    },
  },
  deleteSetlist: {
    written: 'setlists',
    send: async (change) =>
      await api.api.setlists[':id'].$delete(
        { param: { id: readSubject(change, 'setlists').id } },
        change.options,
      ),
  },
  linkSetlist: {
    written: 'setlists',
    movesMoreRowsOf: ['setlists'],
    send: async (change) =>
      await api.api.setlists[':id'].sessions.$post(
        {
          param: { id: readSubject(change, 'setlists').id },
          json: linkedSessionInput.parse(change.input),
        },
        change.options,
      ),
  },
  unlinkSetlist: {
    written: 'setlists',
    movesMoreRowsOf: ['setlists'],
    send: async (change) => {
      const { id } = readSubject(change, 'setlists');
      const { sessionId } = linkedSessionInput.parse(change.input);
      return await api.api.setlists[':id'].sessions[':sessionId'].$delete(
        { param: { id, sessionId } },
        change.options,
      );
    },
  },
  addSetlistEntries: {
    written: 'setlists',
    send: async (change) => {
      const { row } = readSubject(change, 'setlistEntries');
      const added = change.mutations.map((mutation) =>
        readSubject({ ...change, mutations: [mutation] }, 'setlistEntries'),
      );
      return await api.api.setlists[':id'].entries.batch.$post(
        {
          param: { id: row.setlistId },
          json: {
            songIds: added.map((entry) => entry.row.songId),
            entryIds: added.map(({ id }) => id),
          },
        },
        change.options,
      );
    },
  },
  updateSetlistEntry: {
    written: 'setlists',
    send: async (change) => {
      const sent = readSubject(change, 'setlistEntries');
      return await api.api.setlists[':id'].entries[':entryId'].$put(
        {
          param: { id: sent.row.setlistId, entryId: sent.id },
          json: nameWhatWasSeen(sent, sent.changes),
        },
        change.options,
      );
    },
  },
  deleteSetlistEntry: {
    written: 'setlists',
    movesMoreRowsOf: RUNNING_ORDER,
    send: async (change) => {
      const { id: entryId, row } = readSubject(change, 'setlistEntries');
      return await api.api.setlists[':id'].entries[':entryId'].$delete(
        { param: { id: row.setlistId, entryId } },
        change.options,
      );
    },
  },
  restoreSetlistEntry: {
    written: 'setlists',
    movesMoreRowsOf: RUNNING_ORDER,
    send: async (change) =>
      await api.api.setlists[':id'].entries.$post(
        {
          param: { id: readSubject(change, 'setlistEntries').row.setlistId },
          json: restoredEntryInput.parse(change.input),
        },
        change.options,
      ),
  },
  reorderSetlist: {
    written: 'setlists',
    movesMoreRowsOf: RUNNING_ORDER,
    send: async ({ input, options }) => {
      const { setlistId, entryIds, seen } = setlistOrderInput.parse(input);
      return await api.api.setlists[':id'].reorder.$put(
        { param: { id: setlistId }, json: { entryIds, ...seen } },
        options,
      );
    },
    seeNow: ({ input }, { setlistEntries, setlistBreaks }) => {
      const { setlistId } = setlistOrderInput.parse(input);
      const isOfSetlist = (row: { readonly setlistId: string }) => row.setlistId === setlistId;
      const runningOrder = mergeSetlistItems(
        setlistEntries.toArray.filter(isOfSetlist),
        setlistBreaks.toArray.filter(isOfSetlist),
      );
      return { entryIdsSeen: runningOrder.map(({ id }) => id) };
    },
  },
  insertSetlistBreak: {
    written: 'setlists',
    movesMoreRowsOf: RUNNING_ORDER,
    send: async (change) => {
      const { id, row } = readSubject(change, 'setlistBreaks');
      const { afterEntryId } = insertedBreakInput.parse(change.input);
      return await api.api.setlists[':id'].breaks.$post(
        { param: { id: row.setlistId }, json: { id, afterEntryId, label: row.label } },
        change.options,
      );
    },
  },
  renameSetlistBreak: {
    written: 'setlists',
    send: async (change) => {
      const sent = readSubject(change, 'setlistBreaks');
      const { setlistId, label } = sent.row;
      return await api.api.setlists[':id'].breaks[':breakId'].$put(
        { param: { id: setlistId, breakId: sent.id }, json: nameWhatWasSeen(sent, { label }) },
        change.options,
      );
    },
  },
  deleteSetlistBreak: {
    written: 'setlists',
    movesMoreRowsOf: RUNNING_ORDER,
    send: async (change) => {
      const { id: breakId, row } = readSubject(change, 'setlistBreaks');
      return await api.api.setlists[':id'].breaks[':breakId'].$delete(
        { param: { id: row.setlistId, breakId } },
        change.options,
      );
    },
  },
  scoreSong: {
    written: 'setlists',
    send: async (change) => {
      const { setlistId, songId, points } = readSubject(change, 'setlistVotes').row;
      return await api.api.setlists[':id'].votes[':songId'].$put(
        { param: { id: setlistId, songId }, json: { points } },
        change.options,
      );
    },
  },
  setVoteStatus: {
    written: 'setlists',
    send: async (change) => {
      const sent = readSubject(change, 'setlists');
      return await api.api.setlists[':id']['vote-status'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  closeVote: {
    written: 'setlists',
    movesMoreRowsOf: RUNNING_ORDER,
    send: async (change) => {
      const { seen, ...closing } = closedVoteInput.parse(change.input);
      return await api.api.setlists[':id'].close.$post(
        { param: { id: readSubject(change, 'setlists').id }, json: { ...closing, ...seen } },
        change.options,
      );
    },
    seeNow: ({ mutations: [setlist] }, { setlistEntries, setlistBreaks }) => {
      const lists = [setlistEntries, setlistBreaks];
      const isRead = lists.every(({ utils }) => utils.dataUpdatedAt > 0);
      if (!isRead) return undefined;
      const rows = { entries: setlistEntries.toArray, breaks: setlistBreaks.toArray };
      return { itemsSeen: describeItemsSeen(setlist?.key ?? '', rows) };
    },
  },
} as const satisfies BandChangeRequests;
