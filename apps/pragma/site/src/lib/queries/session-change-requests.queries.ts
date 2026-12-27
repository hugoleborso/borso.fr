import { z } from 'zod';
import { api } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import {
  describeSessionBody,
  nameWhatWasSeen,
  readSubject,
  selectHolding,
} from './change-request-body.core';

const copiedGearInput = z.object({
  fromSessionId: z.string(),
  copies: z.array(z.object({ itemId: z.string(), id: z.string() })),
});

// @FollowsBlueprint query-band-change
export const SESSION_CHANGE_REQUESTS = {
  createSession: {
    written: 'sessions',
    send: async (change) =>
      await api.api.sessions.$post(
        { json: describeSessionBody(readSubject(change, 'sessions').row, change.input) },
        change.options,
      ),
  },
  updateSession: {
    written: 'sessions',
    send: async (change) => {
      const sent = readSubject(change, 'sessions');
      return await api.api.sessions[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  deleteSession: {
    written: 'sessions',
    send: async (change) =>
      await api.api.sessions[':id'].$delete(
        { param: { id: readSubject(change, 'sessions').id } },
        change.options,
      ),
  },
  createGearItem: {
    written: 'gear-items',
    send: async (change) => {
      const { sessionId, position: _position, ...item } = readSubject(change, 'gearItems').row;
      return await api.api['gear-items'][':sessionId'].$post(
        { param: { sessionId }, json: item },
        change.options,
      );
    },
  },
  updateGearItem: {
    written: 'gear-items',
    send: async (change) => {
      const sent = readSubject(change, 'gearItems');
      return await api.api['gear-items'][':sessionId'][':id'].$put(
        {
          param: { sessionId: sent.row.sessionId, id: sent.id },
          json: nameWhatWasSeen(sent, { ...sent.changes, ...selectHolding(sent) }),
        },
        change.options,
      );
    },
  },
  deleteGearItem: {
    written: 'gear-items',
    send: async (change) => {
      const { id, row } = readSubject(change, 'gearItems');
      return await api.api['gear-items'][':sessionId'][':id'].$delete(
        { param: { sessionId: row.sessionId, id } },
        change.options,
      );
    },
  },
  copyGearItems: {
    written: 'gear-items',
    movesMoreRowsOf: ['gearItems'],
    send: async (change) =>
      await api.api['gear-items'][':sessionId'].copy.$post(
        {
          param: { sessionId: readSubject(change, 'gearItems').row.sessionId },
          json: copiedGearInput.parse(change.input),
        },
        change.options,
      ),
  },
  createTask: {
    written: 'tasks',
    send: async (change) =>
      await api.api.tasks.$post({ json: readSubject(change, 'tasks').row }, change.options),
  },
  updateTask: {
    written: 'tasks',
    send: async (change) => {
      const sent = readSubject(change, 'tasks');
      return await api.api.tasks[':id'].$put(
        { param: { id: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  deleteTask: {
    written: 'tasks',
    send: async (change) =>
      await api.api.tasks[':id'].$delete(
        { param: { id: readSubject(change, 'tasks').id } },
        change.options,
      ),
  },
} as const satisfies BandChangeRequests;
