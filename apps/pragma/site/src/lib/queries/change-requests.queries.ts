import type { BandCollectionName } from '@domain/read-group.core';
import { z } from 'zod';
import { toLineupPayload } from '../../components/molecules/lineup-editor.core';
import { bandChangeApi } from '../api.client';
import type { BandRow } from '../band/band-lists.setup';
import type { BandChangeRequests, ChangeToSend } from '../band/change-runner.setup';

const instrumentOrderInput = z.object({ instrumentIds: z.array(z.string()) });
const memberInstrumentsInput = z.object({
  memberId: z.string(),
  instrumentIds: z.array(z.string()),
});
const removedFeedInput = z.object({ id: z.string() });

interface SentRow<Name extends BandCollectionName> {
  readonly id: string;
  readonly row: BandRow<Name>;
  readonly changes: Record<string, unknown>;
}

function isRowOf<Name extends BandCollectionName>(
  collection: string,
  name: Name,
  row: object,
): row is BandRow<Name> {
  return collection === name && Object.keys(row).length > 0;
}

function readSubject<Name extends BandCollectionName>(
  { mutations: [subject] }: ChangeToSend,
  name: Name,
): SentRow<Name> {
  if (subject === undefined) throw new Error(`a change of ${name} holds no row`);
  const { collection, type, key, original, modified, changes } = subject;
  const row = type === 'delete' ? original : modified;
  if (!isRowOf(collection, name, row)) throw new Error(`a change of ${name} holds no row`);
  return { id: key, row, changes };
}

/**
 * @Blueprint query-band-change
 * @BlueprintName Change Of The Band
 * @BlueprintUsage Use for every write whose row the phone keeps. One entry here sends the request, and one hook built on `useBandChange` shows the change and names the entry.
 * @BlueprintDescription The hook changes the rows of the collections inside `changeBand`, so TanStack DB draws the change at once, keeps it on the disk with its key and sends it when it can. The entry turns the kept mutations back into one request through the typed client, after a restart too, so it reads nothing but what the change carries. An update sends the fields that changed and no other. A request that is more than its rows, such as a new order, reads the input the hook gave. The name of an entry is on the disk of the phones, so it is never renamed, and an entry whose body changes takes a new name.
 */
export const BAND_CHANGE_REQUESTS = {
  createSong: {
    written: 'songs',
    send: async (change) => {
      const { row } = readSubject(change, 'songs');
      return await bandChangeApi.api.songs.$post(
        { json: { ...row, defaultLineup: toLineupPayload(row.defaultLineup) } },
        change.options,
      );
    },
  },
  updateSong: {
    written: 'songs',
    send: async (change) => {
      const { id, changes } = readSubject(change, 'songs');
      return await bandChangeApi.api.songs[':id'].$put(
        { param: { id }, json: { ...changes } },
        change.options,
      );
    },
  },
  deleteSong: {
    written: 'songs',
    send: async (change) =>
      await bandChangeApi.api.songs[':id'].$delete(
        { param: { id: readSubject(change, 'songs').id } },
        change.options,
      ),
  },
  createInstrument: {
    written: 'instruments',
    send: async (change) =>
      await bandChangeApi.api.instruments.$post(
        { json: readSubject(change, 'instruments').row },
        change.options,
      ),
  },
  updateInstrument: {
    written: 'instruments',
    send: async (change) => {
      const { id, changes } = readSubject(change, 'instruments');
      return await bandChangeApi.api.instruments[':id'].$put(
        { param: { id }, json: { ...changes } },
        change.options,
      );
    },
  },
  reorderInstruments: {
    written: 'instruments',
    send: async ({ input, options }) =>
      await bandChangeApi.api.instruments.order.$put(
        { json: instrumentOrderInput.parse(input) },
        options,
      ),
  },
  deleteInstrument: {
    written: 'instruments',
    send: async (change) =>
      await bandChangeApi.api.instruments[':id'].$delete(
        { param: { id: readSubject(change, 'instruments').id } },
        change.options,
      ),
  },
  createMember: {
    written: 'members',
    send: async (change) =>
      await bandChangeApi.api.members.$post(
        { json: readSubject(change, 'members').row },
        change.options,
      ),
  },
  updateMember: {
    written: 'members',
    send: async (change) => {
      const { id, changes } = readSubject(change, 'members');
      return await bandChangeApi.api.members[':id'].$put(
        { param: { id }, json: { ...changes } },
        change.options,
      );
    },
  },
  deleteMember: {
    written: 'members',
    send: async (change) =>
      await bandChangeApi.api.members[':id'].$delete(
        { param: { id: readSubject(change, 'members').id } },
        change.options,
      ),
  },
  assignMemberInstruments: {
    written: 'members',
    send: async ({ input, options }) => {
      const { memberId, instrumentIds } = memberInstrumentsInput.parse(input);
      return await bandChangeApi.api.members[':id'].instruments.$put(
        { param: { id: memberId }, json: { instrumentIds } },
        options,
      );
    },
  },
  saveMasteryDefault: {
    written: 'mastery',
    send: async (change) =>
      await bandChangeApi.api.mastery.defaults.$put(
        { json: readSubject(change, 'masteryDefaults').row },
        change.options,
      ),
  },
  deleteMasteryDefault: {
    written: 'mastery',
    send: async (change) => {
      const { memberId, instrumentId } = readSubject(change, 'masteryDefaults').row;
      return await bandChangeApi.api.mastery.defaults[':memberId'][':instrumentId'].$delete(
        { param: { memberId, instrumentId } },
        change.options,
      );
    },
  },
  saveTransitionNote: {
    written: 'transition-comments',
    send: async (change) => {
      const { songAId, songBId, comment } = readSubject(change, 'transitionNotes').row;
      return await bandChangeApi.api['transition-comments'][':a'][':b'].$put(
        { param: { a: songAId, b: songBId }, json: { comment } },
        change.options,
      );
    },
  },
  saveContactDetails: {
    written: 'me',
    send: async (change) =>
      await bandChangeApi.api.me.contact.$put(
        { json: { ...readSubject(change, 'me').changes } },
        change.options,
      ),
  },
  removeCalendarFeed: {
    written: 'me',
    send: async ({ input, options }) =>
      await bandChangeApi.api.me['calendar-feeds'][':id'].$delete(
        { param: removedFeedInput.parse(input) },
        options,
      ),
  },
} as const satisfies BandChangeRequests;

export type BandChangeName = keyof typeof BAND_CHANGE_REQUESTS;
