import { bandChangeApi } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { readSubject } from './change-request-body.core';

// @FollowsBlueprint query-band-change
export const TAKE_CHANGE_REQUESTS = {
  deleteTake: {
    written: 'takes',
    movesMoreRowsOf: ['takeComments'],
    send: async (change) =>
      await bandChangeApi.api.takes[':id'].$delete(
        { param: { id: readSubject(change, 'takes').id } },
        change.options,
      ),
  },
  createTakeComment: {
    written: 'takes',
    send: async (change) => {
      const { id, takeId, body, atSeconds } = readSubject(change, 'takeComments').row;
      return await bandChangeApi.api.takes[':id'].comments.$post(
        { param: { id: takeId }, json: { id, body, atSeconds } },
        change.options,
      );
    },
  },
  deleteTakeComment: {
    written: 'takes',
    send: async (change) => {
      const { id: commentId, row } = readSubject(change, 'takeComments');
      return await bandChangeApi.api.takes[':id'].comments[':commentId'].$delete(
        { param: { id: row.takeId, commentId } },
        change.options,
      );
    },
  },
} as const satisfies BandChangeRequests;
