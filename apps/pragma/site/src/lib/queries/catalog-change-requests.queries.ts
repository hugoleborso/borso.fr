import { z } from 'zod';
import { api } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import {
  describeSongBody,
  nameValueSeen,
  nameWhatWasSeen,
  readSubject,
  selectSongBody,
} from './change-request-body.core';
import { nameSongHeld } from './song-cache.core';

const instrumentOrderInput = z.object({
  instrumentIds: z.array(z.string()),
  seen: z.object({ instrumentIdsSeen: z.array(z.string()) }).optional(),
});
const memberInstrumentsInput = z.object({
  memberId: z.string(),
  instrumentIds: z.array(z.string()),
  seen: z.object({ instrumentIdsSeen: z.array(z.string()) }).optional(),
});
const removedFeedInput = z.object({ id: z.string() });
const typedFields = z.looseObject({});

/**
 * @Blueprint query-band-change
 * @BlueprintName Change Of The Band
 * @BlueprintUsage Use for every write whose row the phone keeps. One entry here sends the request, and one hook built on `useBandChange` shows the change and names the entry.
 * @BlueprintDescription The hook changes the rows of the collections inside `changeBand`, so TanStack DB draws the change at once, keeps it on the disk with its key and sends it when it can. The entry turns the kept mutations back into one request through the typed client, after a restart too, so it reads nothing but what the change carries. An update sends the fields that changed and no other. `movesMoreRowsOf` names the lists the server changes beyond the rows the change carries, such as the places of a setlist, so they are read again once it is accepted. A request that is more than its rows, such as a new order, reads the input the hook gave. When that input names what its author saw, `seeNow` names it again from the lists the phone holds, for the day the member sends again a change the server set aside. The name of an entry is on the disk of the phones, so it is never renamed, and an entry whose body changes takes a new name.
 */
export const CATALOG_CHANGE_REQUESTS = {
  createSong: {
    written: 'songs',
    send: async (change) => {
      const song = readSubject(change, 'songs');
      return await api.api.songs.$post({ json: describeSongBody(song) }, change.options);
    },
  },
  updateSong: {
    written: 'songs',
    send: async (change) => {
      const song = readSubject(change, 'songs');
      return await api.api.songs[':id'].$put(
        { param: { id: song.id }, json: selectSongBody(song, change.input) },
        change.options,
      );
    },
    seeNow: ({ mutations: [song], input }, { songs }) =>
      nameSongHeld(typedFields.parse(input), songs.get(song?.key ?? '')),
  },
  deleteSong: {
    written: 'songs',
    send: async (change) =>
      await api.api.songs[':id'].$delete(
        { param: { id: readSubject(change, 'songs').id } },
        change.options,
      ),
  },
  createInstrument: {
    written: 'instruments',
    send: async (change) =>
      await api.api.instruments.$post(
        { json: readSubject(change, 'instruments').row },
        change.options,
      ),
  },
  updateInstrument: {
    written: 'instruments',
    send: async (change) => {
      const sent = readSubject(change, 'instruments');
      return await api.api.instruments[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  reorderInstruments: {
    written: 'instruments',
    send: async ({ input, options }) => {
      const { instrumentIds, seen } = instrumentOrderInput.parse(input);
      return await api.api.instruments.order.$put({ json: { instrumentIds, ...seen } }, options);
    },
    seeNow: (_change, { instruments }) => ({
      instrumentIdsSeen: [...instruments.toArray]
        .sort((left, right) => left.position - right.position)
        .map(({ id }) => id),
    }),
  },
  deleteInstrument: {
    written: 'instruments',
    send: async (change) =>
      await api.api.instruments[':id'].$delete(
        { param: { id: readSubject(change, 'instruments').id } },
        change.options,
      ),
  },
  createMember: {
    written: 'members',
    send: async (change) =>
      await api.api.members.$post({ json: readSubject(change, 'members').row }, change.options),
  },
  updateMember: {
    written: 'members',
    send: async (change) => {
      const sent = readSubject(change, 'members');
      return await api.api.members[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  deleteMember: {
    written: 'members',
    send: async (change) =>
      await api.api.members[':id'].$delete(
        { param: { id: readSubject(change, 'members').id } },
        change.options,
      ),
  },
  assignMemberInstruments: {
    written: 'members',
    send: async ({ input, options }) => {
      const { memberId, instrumentIds, seen } = memberInstrumentsInput.parse(input);
      return await api.api.members[':id'].instruments.$put(
        { param: { id: memberId }, json: { instrumentIds, ...seen } },
        options,
      );
    },
    seeNow: ({ input }, { memberInstruments }) => {
      const { memberId } = memberInstrumentsInput.parse(input);
      return {
        instrumentIdsSeen: memberInstruments.toArray
          .filter((played) => played.memberId === memberId)
          .map(({ instrumentId }) => instrumentId),
      };
    },
  },
  saveMasteryDefault: {
    written: 'mastery',
    send: async (change) => {
      const sent = readSubject(change, 'masteryDefaults');
      return await api.api.mastery.defaults.$put(
        { json: { ...sent.row, ...nameValueSeen(sent, 'score') } },
        change.options,
      );
    },
  },
  deleteMasteryDefault: {
    written: 'mastery',
    send: async (change) => {
      const { memberId, instrumentId } = readSubject(change, 'masteryDefaults').row;
      return await api.api.mastery.defaults[':memberId'][':instrumentId'].$delete(
        { param: { memberId, instrumentId } },
        change.options,
      );
    },
  },
  saveTransitionNote: {
    written: 'transition-comments',
    send: async (change) => {
      const sent = readSubject(change, 'transitionNotes');
      const { songAId, songBId, comment } = sent.row;
      return await api.api['transition-comments'][':a'][':b'].$put(
        { param: { a: songAId, b: songBId }, json: { comment, ...nameValueSeen(sent, 'comment') } },
        change.options,
      );
    },
  },
  saveContactDetails: {
    written: 'me',
    send: async (change) => {
      const sent = readSubject(change, 'me');
      return await api.api.me.contact.$put(
        { json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  removeCalendarFeed: {
    written: 'me',
    send: async ({ input, options }) =>
      await api.api.me['calendar-feeds'][':id'].$delete(
        { param: removedFeedInput.parse(input) },
        options,
      ),
  },
} as const satisfies BandChangeRequests;
