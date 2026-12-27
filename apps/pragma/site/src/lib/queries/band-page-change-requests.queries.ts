import { api } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { nameValueSeen, nameWhatWasSeen, readSubject } from './change-request-body.core';

// @FollowsBlueprint query-band-change
export const BAND_PAGE_CHANGE_REQUESTS = {
  createImprovement: {
    written: 'improvements',
    send: async (change) => {
      const { id, title, details, status, kind } = readSubject(change, 'improvements').row;
      return await api.api.improvements.$post(
        { json: { id, title, details, status, kind } },
        change.options,
      );
    },
  },
  updateImprovement: {
    written: 'improvements',
    send: async (change) => {
      const sent = readSubject(change, 'improvements');
      return await api.api.improvements[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  deleteImprovement: {
    written: 'improvements',
    send: async (change) =>
      await api.api.improvements[':id'].$delete(
        { param: { id: readSubject(change, 'improvements').id } },
        change.options,
      ),
  },
  voteOnImprovement: {
    written: 'improvements',
    send: async (change) => {
      const { id, row } = readSubject(change, 'improvements');
      const { vote } = api.api.improvements[':id'];
      return row.votedByViewer
        ? await vote.$put({ param: { id } }, change.options)
        : await vote.$delete({ param: { id } }, change.options);
    },
  },
  createBar: {
    written: 'bars',
    send: async (change) =>
      await api.api.bars.$post({ json: readSubject(change, 'bars').row }, change.options),
  },
  updateBar: {
    written: 'bars',
    send: async (change) => {
      const sent = readSubject(change, 'bars');
      return await api.api.bars[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  deleteBar: {
    written: 'bars',
    send: async (change) =>
      await api.api.bars[':id'].$delete(
        { param: { id: readSubject(change, 'bars').id } },
        change.options,
      ),
  },
  addBandLink: {
    written: 'band-links',
    send: async (change) => {
      const { createdAt: _createdAt, ...bandLink } = readSubject(change, 'bandLinks').row;
      return await api.api['band-links'].$post({ json: bandLink }, change.options);
    },
  },
  deleteBandLink: {
    written: 'band-links',
    send: async (change) =>
      await api.api['band-links'][':id'].$delete(
        { param: { id: readSubject(change, 'bandLinks').id } },
        change.options,
      ),
  },
  saveOutreachTemplate: {
    written: 'outreach',
    send: async (change) => {
      const sent = readSubject(change, 'outreachTemplate');
      return await api.api.outreach.template.$put(
        { json: { body: sent.row.body ?? '', ...nameValueSeen(sent, 'body') } },
        change.options,
      );
    },
  },
} as const satisfies BandChangeRequests;
