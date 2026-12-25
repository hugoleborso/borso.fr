import { z } from 'zod';
import { bandChangeApi } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { readSubject, selectPassage } from './change-request-body.core';

const sketchInput = z.object({ compositionId: z.string() });

// @FollowsBlueprint query-band-change
export const COMPOSITION_CHANGE_REQUESTS = {
  createComposition: {
    written: 'compositions',
    send: async (change) => {
      const { id, title } = readSubject(change, 'compositions').row;
      return await bandChangeApi.api.compositions.$post({ json: { id, title } }, change.options);
    },
  },
  renameComposition: {
    written: 'compositions',
    send: async (change) => {
      const { id, row } = readSubject(change, 'compositions');
      return await bandChangeApi.api.compositions[':id'].$patch(
        { param: { id }, json: { title: row.title } },
        change.options,
      );
    },
  },
  deleteComposition: {
    written: 'compositions',
    movesMoreRowsOf: ['sketchLanes', 'sketchClips'],
    send: async (change) =>
      await bandChangeApi.api.compositions[':id'].$delete(
        { param: { id: readSubject(change, 'compositions').id } },
        change.options,
      ),
  },
  catalogueComposition: {
    written: 'compositions',
    movesMoreRowsOf: ['songs'],
    send: async (change) => {
      const { id, row } = readSubject(change, 'compositions');
      return await bandChangeApi.api.compositions[':id'].catalogue.$post(
        { param: { id }, json: { songId: row.songId ?? undefined } },
        change.options,
      );
    },
  },
  addSketchLane: {
    written: 'sketches',
    send: async (change) => {
      const { compositionId, ...lane } = readSubject(change, 'sketchLanes').row;
      return await bandChangeApi.api.sketches[':compositionId'].lanes.$post(
        { param: { compositionId }, json: lane },
        change.options,
      );
    },
  },
  renameSketchLane: {
    written: 'sketches',
    send: async (change) => {
      const { id: laneId, row } = readSubject(change, 'sketchLanes');
      return await bandChangeApi.api.sketches[':compositionId'].lanes[':laneId'].$patch(
        { param: { compositionId: row.compositionId, laneId }, json: { name: row.name } },
        change.options,
      );
    },
  },
  deleteSketchLane: {
    written: 'sketches',
    movesMoreRowsOf: ['sketchClips'],
    send: async (change) => {
      const { id: laneId, row } = readSubject(change, 'sketchLanes');
      return await bandChangeApi.api.sketches[':compositionId'].lanes[':laneId'].$delete(
        { param: { compositionId: row.compositionId, laneId } },
        change.options,
      );
    },
  },
  placeSketchClip: {
    written: 'sketches',
    send: async (change) =>
      await bandChangeApi.api.sketches[':compositionId'].clips.$post(
        { param: sketchInput.parse(change.input), json: readSubject(change, 'sketchClips').row },
        change.options,
      ),
  },
  moveSketchClip: {
    written: 'sketches',
    send: async (change) => {
      const { id: clipId, changes } = readSubject(change, 'sketchClips');
      return await bandChangeApi.api.sketches[':compositionId'].clips[':clipId'].$patch(
        { param: { ...sketchInput.parse(change.input), clipId }, json: { ...changes } },
        change.options,
      );
    },
  },
  removeSketchClip: {
    written: 'sketches',
    send: async (change) => {
      const { id: clipId } = readSubject(change, 'sketchClips');
      return await bandChangeApi.api.sketches[':compositionId'].clips[':clipId'].$delete(
        { param: { ...sketchInput.parse(change.input), clipId } },
        change.options,
      );
    },
  },
  createInspiration: {
    written: 'inspirations',
    send: async (change) => {
      const {
        authorMemberId: _authorMemberId,
        authorName: _authorName,
        createdAt: _createdAt,
        sketchCount: _sketchCount,
        ...inspiration
      } = readSubject(change, 'inspirations').row;
      return await bandChangeApi.api.inspirations.$post({ json: inspiration }, change.options);
    },
  },
  updateInspiration: {
    written: 'inspirations',
    send: async (change) => {
      const sent = readSubject(change, 'inspirations');
      return await bandChangeApi.api.inspirations[':id'].$patch(
        { param: { id: sent.id }, json: { ...sent.changes, ...selectPassage(sent) } },
        change.options,
      );
    },
  },
  deleteInspiration: {
    written: 'inspirations',
    send: async (change) =>
      await bandChangeApi.api.inspirations[':id'].$delete(
        { param: { id: readSubject(change, 'inspirations').id } },
        change.options,
      ),
  },
} as const satisfies BandChangeRequests;
