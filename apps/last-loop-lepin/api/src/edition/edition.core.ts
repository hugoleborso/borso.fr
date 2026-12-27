import { isDeepStrictEqual } from 'node:util';
import { mergeFields, type Merge } from '@domain/edition-merge.core';
import { digestTrack } from '@domain/track-digest.core';
import type { GpxMetadata, RaceEdition } from './edition.types';

export interface EditionFields {
  readonly displayName: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly intervalMinutes: number;
}

export interface SeenEdition extends EditionFields {
  readonly trackDigest: number;
}

export type EditionPart = keyof EditionFields | 'track' | 'status';

export const STATUS_BEFORE = {
  setup: 'finished',
  live: 'setup',
  finished: 'live',
} as const satisfies Readonly<Record<RaceEdition['status'], RaceEdition['status']>>;

// @FollowsBlueprint core-decision
export function selectCurrentEdition(editions: readonly RaceEdition[]): RaceEdition | null {
  const live = editions.find((edition) => edition.status === 'live');
  if (live !== undefined) return live;
  const soonestToStart = editions
    .filter((edition) => edition.status === 'setup')
    .toSorted((left, right) => left.startsAt.getTime() - right.startsAt.getTime())[0];
  if (soonestToStart !== undefined) return soonestToStart;
  const lastToEnd = editions.toSorted(
    (left, right) => right.endsAt.getTime() - left.endsAt.getTime(),
  )[0];
  return lastToEnd ?? null;
}

export interface SetupEditionVersions {
  readonly seen: SeenEdition;
  readonly wanted: EditionFields;
  readonly newGpx: GpxMetadata | null;
  readonly saved: RaceEdition;
}

function pickFields(edition: EditionFields): EditionFields {
  return {
    displayName: edition.displayName,
    startsAt: edition.startsAt,
    endsAt: edition.endsAt,
    intervalMinutes: edition.intervalMinutes,
  };
}

function isTrackChangedMeanwhile({ seen, newGpx, saved }: SetupEditionVersions): boolean {
  if (newGpx === null) return false;
  if (isDeepStrictEqual(newGpx, saved.gpx)) return false;
  return seen.trackDigest !== digestTrack(saved.gpx);
}

// @FollowsBlueprint core-decision
export function mergeSetupEdition(
  versions: SetupEditionVersions,
): Merge<EditionFields & { readonly gpx: GpxMetadata }, EditionPart> {
  const { merged, conflicts } = mergeFields({
    seen: pickFields(versions.seen),
    wanted: pickFields(versions.wanted),
    saved: pickFields(versions.saved),
  });
  return {
    merged: { ...merged, gpx: versions.newGpx ?? versions.saved.gpx },
    conflicts: isTrackChangedMeanwhile(versions) ? [...conflicts, 'track'] : conflicts,
  };
}
