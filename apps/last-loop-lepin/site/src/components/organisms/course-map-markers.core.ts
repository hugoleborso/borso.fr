import { MINIMUM_INTERVAL_MINUTES } from '@domain/edition-limits.core';
import { locateDistanceOnTrack, orderStationsAlongTrack } from '@domain/station-passage.core';
import { formatPercent } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import type {
  LatLngDto,
  RaceEditionDto,
  RankedRunnerDto,
  StationDto,
  StationPassageDto,
} from '../../lib/race.types';
import { selectRunnerStatusLoop } from '../../lib/runner-status.utils';
import {
  avatarHtmlWithPhoto,
  type Indexed,
  indexTrack,
  projectFraction,
  projectFractionAlongMonotonicTimeFractions,
  type RaceTimingInputs,
  runnerDistanceFraction,
  type RunnerDistanceFraction,
} from './course-map.utils';

const MINUTES_TO_MS = 60_000;

export type ProjectionMode = 'recorded-pace' | 'linear-fallback';

export type MarkerTitleKey = 'course-map.runner-at-corral' | 'course-map.runner-progress';

export interface MarkerTitleParameters {
  readonly name: string;
  readonly loopCount: number;
  readonly loop: number;
  readonly percent: string;
}

export interface RunnerMarker {
  readonly runnerKey: string;
  readonly runnerSlug: string;
  readonly position: LatLngDto;
  readonly avatarHtml: string;
  readonly titleKey: MarkerTitleKey;
  readonly titleParameters: MarkerTitleParameters;
}

export interface StationMarker {
  readonly stationId: string;
  readonly name: string;
  readonly position: LatLngDto;
}

const NO_OBSERVATIONS: ReadonlyMap<string, number> = new Map();
const WHOLE_LOOP_FRACTION = 1;

// @FollowsBlueprint core-view-projection
export function listStationMarkers(
  points: readonly LatLngDto[],
  stations: readonly StationDto[],
): readonly StationMarker[] {
  return orderStationsAlongTrack(stations).flatMap((station) =>
    listPresent(locateDistanceOnTrack(points, station.distanceMeters)).map((position) => ({
      stationId: station.id,
      name: station.name,
      position,
    })),
  );
}

// @FollowsBlueprint core-view-projection
export function collectObservedFractions(
  edition: RaceEditionDto,
  stations: readonly StationDto[],
  passages: readonly StationPassageDto[],
  nowMs: number,
): ReadonlyMap<string, number> {
  const totalMeters = edition.gpx.distanceMeters;
  if (totalMeters <= 0) return NO_OBSERVATIONS;
  const runningLoop = projectCurrentLoopIndex(edition.startsAt, edition.intervalMinutes, nowMs);
  const distanceByStationId = new Map(
    stations.map((station) => [station.id, station.distanceMeters]),
  );
  const observed = new Map<string, number>();
  for (const passage of passages) {
    if (passage.loopIndex !== runningLoop) continue;
    const stationMeters = distanceByStationId.get(passage.stationId);
    if (stationMeters === undefined) continue;
    const fraction = Math.min(WHOLE_LOOP_FRACTION, stationMeters / totalMeters);
    observed.set(passage.runnerSlug, Math.max(observed.get(passage.runnerSlug) ?? 0, fraction));
  }
  return observed;
}

export function selectProjectionMode(
  pointTimeFractions: readonly number[] | undefined,
): ProjectionMode {
  if (pointTimeFractions === undefined) return 'linear-fallback';
  return 'recorded-pace';
}

export function projectCurrentLoopIndex(
  startsAt: string,
  intervalMinutes: number,
  nowMs: number,
): number {
  const loopMs = Math.max(intervalMinutes, MINIMUM_INTERVAL_MINUTES) * MINUTES_TO_MS;
  const elapsedMs = Math.max(0, nowMs - new Date(startsAt).getTime());
  return Math.floor(elapsedMs / loopMs) + 1;
}

function projectPosition(
  track: Indexed,
  fraction: number,
  pointTimeFractions: readonly number[] | undefined,
): LatLngDto {
  if (pointTimeFractions === undefined) return projectFraction(track, fraction);
  return projectFractionAlongMonotonicTimeFractions(track, fraction, pointTimeFractions);
}

function describeMarkerTitle(
  entry: RankedRunnerDto,
  isRestingAtCorral: boolean,
  fraction: number,
  currentLoopIndex: number,
): { key: MarkerTitleKey; parameters: MarkerTitleParameters } {
  const loopCount = selectRunnerStatusLoop(entry.status);
  const parameters: MarkerTitleParameters = {
    name: entry.runner.displayName,
    loopCount,
    loop: currentLoopIndex,
    percent: formatPercent(fraction),
  };
  if (isRestingAtCorral) return { key: 'course-map.runner-at-corral', parameters };
  return { key: 'course-map.runner-progress', parameters };
}

export function overlayObservedFraction<Projected extends RunnerDistanceFraction>(
  projected: Projected,
  observedFraction: number | undefined,
): Projected {
  if (projected.restingAtCorral || observedFraction === undefined) return projected;
  return { ...projected, fraction: Math.max(projected.fraction, observedFraction) };
}

// @FollowsBlueprint core-view-projection
export function listRunnerMarkers(
  edition: RaceEditionDto,
  ranked: readonly RankedRunnerDto[],
  nowMs: number,
  observedFractions: ReadonlyMap<string, number> = NO_OBSERVATIONS,
): readonly RunnerMarker[] {
  const track = indexTrack(edition.gpx.trackJson.points);
  if (track.total === 0) return [];
  const pointTimeFractions = edition.gpx.trackJson.pointTimeFractions;
  const timingInputs: RaceTimingInputs = {
    status: edition.status,
    startsAt: edition.startsAt,
    intervalMinutes: edition.intervalMinutes,
  };
  const currentLoopIndex = projectCurrentLoopIndex(
    edition.startsAt,
    edition.intervalMinutes,
    nowMs,
  );
  const markers: RunnerMarker[] = [];
  for (const entry of ranked) {
    const projected = runnerDistanceFraction(timingInputs, entry, nowMs);
    if (projected === null) continue;
    const computed = overlayObservedFraction(projected, observedFractions.get(entry.runner.slug));
    const title = describeMarkerTitle(
      entry,
      computed.restingAtCorral,
      computed.fraction,
      currentLoopIndex,
    );
    markers.push({
      runnerKey: `${entry.runner.editionSlug}-${entry.runner.slug}`,
      runnerSlug: entry.runner.slug,
      position: projectPosition(track, computed.fraction, pointTimeFractions),
      avatarHtml: avatarHtmlWithPhoto({
        displayName: entry.runner.displayName,
        photoUrl: entry.runner.photoUrl,
        slug: entry.runner.slug,
      }),
      titleKey: title.key,
      titleParameters: title.parameters,
    });
  }
  return markers;
}

// @FollowsBlueprint core-view-projection
export function projectLoopProgressBySlug(
  edition: RaceEditionDto,
  ranked: readonly RankedRunnerDto[],
  nowMs: number,
  observedFractions: ReadonlyMap<string, number> = NO_OBSERVATIONS,
): ReadonlyMap<string, number> {
  const timingInputs: RaceTimingInputs = {
    status: edition.status,
    startsAt: edition.startsAt,
    intervalMinutes: edition.intervalMinutes,
  };
  const progress = new Map<string, number>();
  for (const entry of ranked) {
    const projected = runnerDistanceFraction(timingInputs, entry, nowMs);
    if (projected === null) continue;
    const computed = overlayObservedFraction(projected, observedFractions.get(entry.runner.slug));
    const fraction = computed.restingAtCorral ? WHOLE_LOOP_FRACTION : computed.fraction;
    progress.set(entry.runner.slug, Math.min(fraction, WHOLE_LOOP_FRACTION));
  }
  return progress;
}
