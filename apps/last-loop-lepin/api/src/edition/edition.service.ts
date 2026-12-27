import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { DEFAULT_INTERVAL_MINUTES, isEditionScheduleOrdered } from '@domain/edition-limits.core';
import { type GpxTrack, parseGpx } from '../helpers/gpx/gpx.core';
import { computeSunriseSunset } from '../helpers/sun/sun.core';
import type { DatabaseExecutor, DatabaseTransaction } from '../database/client';
import { clearEditionPunchHistoryWithin } from '../punch/punch.service';
import { clearEditionRoster } from '../runner/runner.service';
import { selectCurrentEdition } from './edition-selection.core';
import {
  claimEditionInSetup,
  deleteEdition,
  didLockEditionWithin,
  didUpdateEditionStatus,
  findEditionBySlug,
  keepEditionWithin,
  type KeptEdition,
  didInsertEdition,
  listEditions,
  listEditionsWithin,
  updateEditionSetup,
  runInOneTransaction,
  upsertEdition,
} from './edition.repository';
import type { GpxMetadata, RaceEdition } from './edition.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { hasEdition, keepEditionWithin, type KeptEdition } from './edition.repository';
export {
  EDITION_ALREADY_STARTED_REASON,
  EDITION_ENDS_BEFORE_START_REASON,
} from '@domain/edition-limits.core';

function trackJsonOmittingAbsentSeries(track: GpxTrack): GpxMetadata['trackJson'] {
  const base: GpxMetadata['trackJson'] = { points: track.points };
  const withTimings: GpxMetadata['trackJson'] =
    track.pointTimeFractions === null
      ? base
      : { ...base, pointTimeFractions: track.pointTimeFractions };
  if (track.pointElevations === null) return withTimings;
  return { ...withTimings, pointElevations: track.pointElevations };
}

// @FollowsBlueprint named-domain-error
export class EditionAlreadyExistsError extends Error {
  override readonly name = 'EditionAlreadyExistsError';
}

// @FollowsBlueprint named-domain-error
export class EditionNotFoundError extends Error {
  override readonly name = 'EditionNotFoundError';
}

// @FollowsBlueprint named-domain-error
export class EditionScheduleInvertedError extends Error {
  override readonly name = 'EditionScheduleInvertedError';
}

// @FollowsBlueprint named-domain-error
export class EditionNotInSetupError extends Error {
  override readonly name = 'EditionNotInSetupError';
}

/**
 * @Blueprint service-facade-reexport
 * @BlueprintName Service Facade Re-export
 * @BlueprintUsage Use for an error another module raises that the controller has to catch, so the controller still imports one module per slice.
 * @BlueprintDescription Re-exports the parser and calculator errors this service lets through, so `edition.controller.ts` catches `GpxParseError` and `SunCalculationError` from the slice's own service rather than importing from `helpers/gpx` and `helpers/sun` directly.
 */
export { GpxParseError } from '../helpers/gpx/gpx.core';
export { SunCalculationError } from '../helpers/sun/sun.core';

export interface CreateEditionInput {
  readonly slug: string;
  readonly displayName: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly intervalMinutes?: number;
  readonly gpxXml: string;
}

// @FollowsBlueprint service-orchestration
export async function createEdition(input: CreateEditionInput): Promise<RaceEdition> {
  if (!isEditionScheduleOrdered(input.startsAt, input.endsAt)) {
    throw new EditionScheduleInvertedError('startsAt must precede endsAt');
  }

  const track = parseGpx(input.gpxXml);
  const { sunriseAt, sunsetAt } = computeSunriseSunset(track.startLatLng, input.startsAt);

  const edition: RaceEdition = {
    slug: input.slug,
    displayName: input.displayName,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    sunriseAt,
    sunsetAt,
    intervalMinutes: input.intervalMinutes ?? DEFAULT_INTERVAL_MINUTES,
    gpx: {
      distanceMeters: track.distanceMeters,
      elevationGainMeters: track.elevationGainMeters,
      trackJson: trackJsonOmittingAbsentSeries(track),
      startLatLng: track.startLatLng,
    },
    status: 'setup',
  };
  addWideEventFields({
    'edition.slug': edition.slug,
    'edition.status': edition.status,
    'edition.distance_m': edition.gpx.distanceMeters,
    'edition.track_points': track.points.length,
  });
  if (!(await didInsertEdition(edition))) {
    throw new EditionAlreadyExistsError(`edition "${input.slug}" already exists`);
  }
  return edition;
}

export async function getEdition(slug: string): Promise<RaceEdition> {
  const edition = await findEditionBySlug(slug);
  if (edition === null) throw new EditionNotFoundError(`edition "${slug}" not found`);
  addWideEventFields({ 'edition.slug': edition.slug, 'edition.status': edition.status });
  return edition;
}

export async function getEditionOrNull(slug: string): Promise<RaceEdition | null> {
  return findEditionBySlug(slug);
}

export async function getAllEditions(): Promise<readonly RaceEdition[]> {
  const editions = await listEditions();
  addWideEventFields({ 'edition.listed': editions.length });
  return editions;
}

export interface CreateEditionFromIsoInput {
  readonly slug: string;
  readonly displayName: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly intervalMinutes?: number;
  readonly gpxXml: string;
}

export async function createEditionFromInput(
  input: CreateEditionFromIsoInput,
): Promise<RaceEdition> {
  return createEdition({
    slug: input.slug,
    displayName: input.displayName,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    ...(input.intervalMinutes === undefined ? {} : { intervalMinutes: input.intervalMinutes }),
    gpxXml: input.gpxXml,
  });
}

export interface ReplaceEditionFromIsoInput extends Omit<
  UpdateSetupEditionInput,
  'startsAt' | 'endsAt'
> {
  readonly startsAt?: string | undefined;
  readonly endsAt?: string | undefined;
}

export async function replaceEditionFromInput(
  slug: string,
  input: ReplaceEditionFromIsoInput,
): Promise<RaceEdition> {
  const { startsAt, endsAt, ...unchangedInShape } = input;
  return replaceSetupEdition(slug, {
    ...unchangedInShape,
    ...(startsAt === undefined ? {} : { startsAt: new Date(startsAt) }),
    ...(endsAt === undefined ? {} : { endsAt: new Date(endsAt) }),
  });
}

export async function getCurrentEdition(): Promise<RaceEdition | null> {
  const editions = await listEditions();
  const current = selectCurrentEdition(editions);
  addWideEventFields({
    'edition.listed': editions.length,
    'edition.slug': current?.slug,
    'edition.status': current?.status,
  });
  return current;
}

export async function transitionEditionStatus(
  slug: string,
  status: RaceEdition['status'],
): Promise<void> {
  const edition = await getEdition(slug);
  addWideEventFields({ 'edition.to_status': status });
  if (edition.status === status) return;
  if (!(await didUpdateEditionStatus(slug, status))) {
    throw new EditionNotFoundError(`edition "${slug}" not found`);
  }
}

export interface UpdateSetupEditionInput {
  readonly displayName?: string | undefined;
  readonly startsAt?: Date | undefined;
  readonly endsAt?: Date | undefined;
  readonly intervalMinutes?: number | undefined;
  readonly gpxXml?: string | undefined;
  readonly seen?: SeenValues | undefined;
}

function buildReplacedEdition(
  existing: RaceEdition,
  input: UpdateSetupEditionInput,
  newTrack: GpxTrack | null,
): RaceEdition {
  const startLatLng = newTrack?.startLatLng ?? existing.gpx.startLatLng;
  const startsAt = input.startsAt ?? existing.startsAt;
  const { sunriseAt, sunsetAt } = computeSunriseSunset(startLatLng, startsAt);
  return {
    ...existing,
    displayName: input.displayName ?? existing.displayName,
    startsAt,
    endsAt: input.endsAt ?? existing.endsAt,
    sunriseAt,
    sunsetAt,
    intervalMinutes: input.intervalMinutes ?? existing.intervalMinutes,
    gpx:
      newTrack === null
        ? existing.gpx
        : {
            distanceMeters: newTrack.distanceMeters,
            elevationGainMeters: newTrack.elevationGainMeters,
            trackJson: trackJsonOmittingAbsentSeries(newTrack),
            startLatLng: newTrack.startLatLng,
          },
  };
}

export async function requireEditionWithin(
  executor: DatabaseTransaction,
  slug: string,
): Promise<KeptEdition> {
  const edition = await keepEditionWithin(executor, slug);
  if (edition === null) throw new EditionNotFoundError(`edition "${slug}" not found`);
  return edition;
}

export async function runInKeptEdition<Result>(
  slug: string,
  work: (edition: KeptEdition) => Promise<Result>,
): Promise<Result> {
  return await runInOneTransaction(async (executor) =>
    work(await requireEditionWithin(executor, slug)),
  );
}

export async function lockEditionWithin(executor: DatabaseExecutor, slug: string): Promise<void> {
  if (!(await didLockEditionWithin(executor, slug))) {
    throw new EditionNotFoundError(`edition "${slug}" not found`);
  }
}

async function claimSetupEdition(executor: DatabaseExecutor, slug: string): Promise<RaceEdition> {
  const claimed = await claimEditionInSetup(executor, slug);
  if (claimed === null) {
    await getEdition(slug);
    throw new EditionNotInSetupError(slug);
  }
  addWideEventFields({ 'edition.slug': claimed.slug, 'edition.status': claimed.status });
  return claimed;
}

// @FollowsBlueprint service-orchestration
export async function replaceSetupEdition(
  slug: string,
  input: UpdateSetupEditionInput,
): Promise<RaceEdition> {
  return await runInOneTransaction(async (executor) => {
    const existing = await claimSetupEdition(executor, slug);
    const newTrack =
      input.gpxXml === undefined || input.gpxXml.length === 0 ? null : parseGpx(input.gpxXml);
    addWideEventFields({ 'edition.has_new_track': newTrack !== null });
    const replaced = buildReplacedEdition(existing, input, newTrack);
    refuseUnseenChange(input.seen, replaced, existing);
    if (!isEditionScheduleOrdered(replaced.startsAt, replaced.endsAt)) {
      throw new EditionScheduleInvertedError('startsAt must precede endsAt');
    }
    await updateEditionSetup(executor, slug, replaced);
    return replaced;
  });
}

export async function removeSetupEdition(slug: string): Promise<RaceEdition | null> {
  return await runInOneTransaction(async (executor) => {
    await lockEditionWithin(executor, slug);
    await claimSetupEdition(executor, slug);
    await clearEditionPunchHistoryWithin(executor, slug);
    await clearEditionRoster(executor, slug);
    await deleteEdition(executor, slug);
    return selectCurrentEdition(await listEditionsWithin(executor));
  });
}

export async function seedEdition(edition: RaceEdition): Promise<void> {
  await upsertEdition(edition);
}

export { computeSunriseSunset } from '../helpers/sun/sun.core';
