import type { DehydratedState, QueryKey } from '@tanstack/react-query';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { z } from 'zod';
import { fillFieldsAddedSince, readBandListName } from '../band/band-lists.core';
import { AUTH_QUERY_ROOT } from '../../components/organisms/session-gate.core';
import { concertRegistrationKeys } from './concert-registrations.queries';
import { songKeys } from './songs.queries';

export const OTHER_READS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const SONG_PREVIEW_ROOT = songKeys.preview('').slice(0, -1);
const REMEMBERED_REGISTRATION_ROOT = concertRegistrationKeys.remembered('').slice(0, -1);
const FRIENDS_OF_ANOTHER_CONCERT_ROOT = concertRegistrationKeys.ofAnotherConcert('').slice(0, -1);
const ROOTS_KEPT_IN_MEMORY: readonly QueryKey[] = [
  SONG_PREVIEW_ROOT,
  REMEMBERED_REGISTRATION_ROOT,
  FRIENDS_OF_ANOTHER_CONCERT_ROOT,
];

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

const keptRowsSchema = z.looseObject({ rows: z.array(z.looseObject({})) });

// @FollowsBlueprint core-projection
export function fillKeptSongs({ queryKey, state }: PersistableQuery): unknown {
  if (readBandListName(queryKey) !== 'songs') return state.data;
  const kept = keptRowsSchema.safeParse(state.data);
  if (!kept.success) return state.data;
  return { ...kept.data, rows: kept.data.rows.map((row) => fillFieldsAddedSince('songs', row)) };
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

function isKeptUntilSignOut(queryKey: QueryKey): boolean {
  return queryKey[0] === AUTH_QUERY_ROOT || readBandListName(queryKey) !== null;
}

function isStillKept({ queryKey, state }: KeptQuery, now: number): boolean {
  return isKeptUntilSignOut(queryKey) || now - state.dataUpdatedAt <= OTHER_READS_MAX_AGE_MS;
}

// @FollowsBlueprint core-decision
export function reopenKeptReads(
  kept: PersistedClient,
  build: string,
  now: number,
): PersistedClient {
  const isSameBuild = kept.buster === build;
  return {
    ...kept,
    buster: build,
    clientState: {
      ...kept.clientState,
      queries: kept.clientState.queries
        .filter((query) => isStillKept(query, now))
        .map((query) => reopenQuery(query, isSameBuild)),
    },
  };
}
