import { bandChangeApi } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { readSubject } from './change-request-body.core';

// @FollowsBlueprint query-band-change
export const BAND_PAGE_CHANGE_REQUESTS = {
  createImprovement: {
    written: 'improvements',
    send: async (change) => {
      const { id, title, details, status, kind } = readSubject(change, 'improvements').row;
      return await bandChangeApi.api.improvements.$post(
        { json: { id, title, details, status, kind } },
        change.options,
      );
    },
  },
  updateImprovement: {
    written: 'improvements',
    send: async (change) => {
      const { id, changes } = readSubject(change, 'improvements');
      return await bandChangeApi.api.improvements[':id'].$put(
        { param: { id }, json: { ...changes } },
        change.options,
      );
    },
  },
  deleteImprovement: {
    written: 'improvements',
    send: async (change) =>
      await bandChangeApi.api.improvements[':id'].$delete(
        { param: { id: readSubject(change, 'improvements').id } },
        change.options,
      ),
  },
  voteOnImprovement: {
    written: 'improvements',
    send: async (change) => {
      const { id, row } = readSubject(change, 'improvements');
      const { vote } = bandChangeApi.api.improvements[':id'];
      return row.votedByViewer
        ? await vote.$put({ param: { id } }, change.options)
        : await vote.$delete({ param: { id } }, change.options);
    },
  },
  createBar: {
    written: 'bars',
    send: async (change) =>
      await bandChangeApi.api.bars.$post({ json: readSubject(change, 'bars').row }, change.options),
  },
  updateBar: {
    written: 'bars',
    send: async (change) => {
      const { id, changes } = readSubject(change, 'bars');
      return await bandChangeApi.api.bars[':id'].$put(
        { param: { id }, json: { ...changes } },
        change.options,
      );
    },
  },
  deleteBar: {
    written: 'bars',
    send: async (change) =>
      await bandChangeApi.api.bars[':id'].$delete(
        { param: { id: readSubject(change, 'bars').id } },
        change.options,
      ),
  },
  addBandLink: {
    written: 'band-links',
    send: async (change) => {
      const { createdAt: _createdAt, ...bandLink } = readSubject(change, 'bandLinks').row;
      return await bandChangeApi.api['band-links'].$post({ json: bandLink }, change.options);
    },
  },
  deleteBandLink: {
    written: 'band-links',
    send: async (change) =>
      await bandChangeApi.api['band-links'][':id'].$delete(
        { param: { id: readSubject(change, 'bandLinks').id } },
        change.options,
      ),
  },
  saveOutreachTemplate: {
    written: 'outreach',
    send: async (change) =>
      await bandChangeApi.api.outreach.template.$put(
        { json: { body: readSubject(change, 'outreachTemplate').row.body ?? '' } },
        change.options,
      ),
  },
} as const satisfies BandChangeRequests;
