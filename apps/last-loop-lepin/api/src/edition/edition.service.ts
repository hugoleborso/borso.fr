import { DEFAULT_INTERVAL_MINUTES, isEditionScheduleOrdered } from '@domain/edition-limits.core';
import { selectCurrentEdition } from '@domain/edition-selection.core';
import { type GpxTrack, parseGpx } from '../helpers/gpx/gpx.core';
import type { DatabaseExecutor, DatabaseTransaction } from '../database/client';
import { computeSunriseSunset } from '../helpers/sun/sun.core';
import { clearEditionPunchHistoryWithin } from '../punch/punch.service';
import { clearEditionRoster } from '../runner/runner.service';
import {
  type EditionFields,
  type EditionPart,
  mergeSetupEdition,
  type SeenEdition,
} from './edition.core';
import {
  didDeleteEditionInSetup,
  findEditionBySlug,
  findEditionForUpdate,
  didInsertEdition,
  keepEditionWithin,
  type KeptEdition,
  listEditions,
  didUpdateEditionInSetup,
  runInOneTransaction,
  didUpdateEditionStatus,
  upsertEdition,
} from './edition.repository';
import type { UpdateEditionInput } from './edition.schema';
import type { GpxMetadata, RaceEdition } from './edition.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { hasEdition, keepEditionWithin, type KeptEdition } from './edition.repository';
export { EDITION_ENDS_BEFORE_START_REASON } from '@domain/edition-limits.core';
export { EDITION_PART_CHANGED_ERROR } from '@domain/edition-merge.core';

function trackJsonOmittingAbsentSeries(track: GpxTrack): GpxMetadata['trackJson'] {
  const base: GpxMetadata['trackJson'] = { points: track.points };
  const withTimings: GpxMetadata['trackJson'] =
    track.pointTimeFractions === null
      ? base
      : { ...base, pointTimeFractions: track.pointTimeFractions };
  if (track.pointElevations === null) return withTimings;
  return { ...withTimings, pointElevations: track.pointElevations };
}

function buildGpxMetadata(track: GpxTrack): GpxMetadata {
  return {
    distanceMeters: track.distanceMeters,
    elevationGainMeters: track.elevationGainMeters,
    trackJson: trackJsonOmittingAbsentSeries(track),
    startLatLng: track.startLatLng,
  };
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
  constructor(readonly current: RaceEdition | null) {
    super('startsAt must precede endsAt');
  }
}

// @FollowsBlueprint named-domain-error
export class EditionPartChangedError extends Error {
  override readonly name = 'EditionPartChangedError';
  constructor(
    readonly parts: readonly EditionPart[],
    readonly current: RaceEdition,
  ) {
    super(`${parts.join(', ')} changed meanwhile`);
  }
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
    throw new EditionScheduleInvertedError(null);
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
    gpx: buildGpxMetadata(track),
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

export async function lockEdition(executor: DatabaseExecutor, slug: string): Promise<RaceEdition> {
  const edition = await findEditionForUpdate(executor, slug);
  if (edition === null) throw new EditionNotFoundError(`edition "${slug}" not found`);
  addWideEventFields({ 'edition.slug': edition.slug, 'edition.status': edition.status });
  return edition;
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

export async function replaceEditionFromInput(
  slug: string,
  { seen, ...input }: UpdateEditionInput,
): Promise<RaceEdition> {
  return replaceSetupEdition(slug, {
    displayName: input.displayName,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    intervalMinutes: input.intervalMinutes ?? seen.intervalMinutes,
    ...(input.gpxXml === undefined ? {} : { gpxXml: input.gpxXml }),
    seen: { ...seen, startsAt: new Date(seen.startsAt), endsAt: new Date(seen.endsAt) },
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
  if (!(await didUpdateEditionStatus(slug, status))) throw new EditionNotFoundError(slug);
}

export interface UpdateSetupEditionInput extends EditionFields {
  readonly gpxXml?: string;
  readonly seen: SeenEdition;
}

// @FollowsBlueprint service-orchestration
export async function replaceSetupEdition(
  slug: string,
  { seen, gpxXml, ...wanted }: UpdateSetupEditionInput,
): Promise<RaceEdition> {
  const newGpx = gpxXml === undefined ? null : buildGpxMetadata(parseGpx(gpxXml));
  addWideEventFields({ 'edition.has_new_track': newGpx !== null });
  return await runInOneTransaction(async (executor) => {
    const saved = await lockEdition(executor, slug);
    if (saved.status !== 'setup') throw new EditionNotInSetupError(slug);
    const { merged, conflicts } = mergeSetupEdition({ seen, wanted, newGpx, saved });
    if (conflicts.length > 0) {
      addWideEventFields({ 'edition.conflicting_parts': conflicts.join(', ') });
      throw new EditionPartChangedError(conflicts, saved);
    }
    if (!isEditionScheduleOrdered(merged.startsAt, merged.endsAt)) {
      throw new EditionScheduleInvertedError(saved);
    }
    const replaced: RaceEdition = {
      ...saved,
      ...merged,
      ...computeSunriseSunset(merged.gpx.startLatLng, merged.startsAt),
    };
    if (!(await didUpdateEditionInSetup(executor, slug, replaced))) {
      throw new EditionNotInSetupError(slug);
    }
    return replaced;
  });
}

export async function removeSetupEdition(slug: string): Promise<RaceEdition | null> {
  const existing = await getEdition(slug);
  if (existing.status !== 'setup') throw new EditionNotInSetupError(slug);
  const editions = await listEditions();
  await runInOneTransaction(async (executor) => {
    if (!(await didDeleteEditionInSetup(executor, slug))) throw new EditionNotInSetupError(slug);
    await clearEditionPunchHistoryWithin(executor, slug);
    await clearEditionRoster(executor, slug);
  });
  const nextCurrent = selectCurrentEdition(editions.filter((edition) => edition.slug !== slug));
  addWideEventFields({ 'edition.next_current_slug': nextCurrent?.slug });
  return nextCurrent;
}

export async function seedEdition(edition: RaceEdition): Promise<void> {
  await upsertEdition(edition);
}

export { computeSunriseSunset } from '../helpers/sun/sun.core';
