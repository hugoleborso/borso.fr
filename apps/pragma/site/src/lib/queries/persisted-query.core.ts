import type { DehydratedState, QueryKey } from '@tanstack/react-query';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { z } from 'zod';
import { concertRegistrationKeys } from './concert-registrations.queries';
import { songKeys } from './songs.queries';

const SONG_PREVIEW_ROOT = songKeys.preview('').slice(0, -1);
const REMEMBERED_REGISTRATION_ROOT = concertRegistrationKeys.remembered('').slice(0, -1);
const ROOTS_KEPT_IN_MEMORY: readonly QueryKey[] = [SONG_PREVIEW_ROOT, REMEMBERED_REGISTRATION_ROOT];

// @FollowsBlueprint core-decision
export function isQueryKeyPersisted(queryKey: QueryKey): boolean {
  return !ROOTS_KEPT_IN_MEMORY.some((root) =>
    root.every((part, index) => queryKey[index] === part),
  );
}

export interface PersistableQuery {
  readonly queryKey: QueryKey;
  readonly state: { readonly data: unknown };
}

export function isQueryPersisted(query: PersistableQuery): boolean {
  return query.state.data !== undefined && isQueryKeyPersisted(query.queryKey);
}

type KeptQuery = DehydratedState['queries'][number];

const keptSongSchema = z.looseObject({ sourceTracks: z.array(z.unknown()).default([]) });
const keptSongReadSchema = z.union([
  z.looseObject({ songs: z.array(keptSongSchema) }),
  z.looseObject({ song: keptSongSchema }),
]);

// @FollowsBlueprint core-projection
export function fillKeptSongs({ queryKey, state }: PersistableQuery): unknown {
  if (queryKey[0] !== songKeys.all[0]) return state.data;
  const read = keptSongReadSchema.safeParse(state.data);
  return read.success ? read.data : state.data;
}

function reopenQuery(query: KeptQuery, isSameBuild: boolean): KeptQuery {
  const { state } = query;
  return {
    ...query,
    state: {
      ...state,
      data: fillKeptSongs(query),
      status: 'success',
      error: null,
      errorUpdateCount: 0,
      isInvalidated: state.isInvalidated || !isSameBuild,
    },
  };
}

// @FollowsBlueprint core-decision
export function reopenKeptReads(kept: PersistedClient, build: string): PersistedClient {
  const isSameBuild = kept.buster === build;
  return {
    ...kept,
    buster: build,
    clientState: {
      ...kept.clientState,
      queries: kept.clientState.queries.map((query) => reopenQuery(query, isSameBuild)),
    },
  };
}
