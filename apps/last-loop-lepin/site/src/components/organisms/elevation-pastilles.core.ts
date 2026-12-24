import type { RaceEditionDto, RankedRunnerDto } from '../../lib/race.types';
import { buildRunnerAvatar } from '../../lib/runner-avatar.utils';
import { overlayObservedFraction } from './course-map-markers.core';
import { type RaceTimingInputs, runnerDistanceFraction } from './course-map.utils';
import type { ProfileGeometry } from './elevation-profile.utils';

const MINIMUM_PROFILE_POINTS = 2;
const WHOLE_LOOP_FRACTION = 1;
const NO_OBSERVATIONS: ReadonlyMap<string, number> = new Map();

export interface ElevationPastille {
  readonly runnerKey: string;
  readonly runnerSlug: string;
  readonly centerX: number;
  readonly centerY: number;
  readonly initials: string;
  readonly backgroundColor: string;
  readonly photoUrl: string | null;
}

export function hasElevationSamples(edition: RaceEditionDto): boolean {
  const pointElevations = edition.gpx.trackJson.pointElevations;
  if (pointElevations === undefined) return false;
  if (pointElevations.length < MINIMUM_PROFILE_POINTS) return false;
  return edition.gpx.trackJson.points.length >= MINIMUM_PROFILE_POINTS;
}

// @FollowsBlueprint core-view-projection
export function listElevationPastilles(
  edition: RaceEditionDto,
  ranked: readonly RankedRunnerDto[],
  nowMs: number,
  geometry: ProfileGeometry,
  viewBoxWidth: number,
  observedFractions: ReadonlyMap<string, number> = NO_OBSERVATIONS,
): readonly ElevationPastille[] {
  const timingInputs: RaceTimingInputs = {
    status: edition.status,
    startsAt: edition.startsAt,
    intervalMinutes: edition.intervalMinutes,
  };
  const pastilles: ElevationPastille[] = [];
  for (const entry of ranked) {
    const projected = runnerDistanceFraction(timingInputs, entry, nowMs);
    if (projected === null) continue;
    const computed = overlayObservedFraction(projected, observedFractions.get(entry.runner.slug));
    if (computed.restingAtCorral) continue;
    const avatar = buildRunnerAvatar({
      displayName: entry.runner.displayName,
      photoUrl: entry.runner.photoUrl,
    });
    const fallback = avatar.kind === 'photo' ? avatar.fallback : avatar;
    pastilles.push({
      runnerKey: `${entry.runner.editionSlug}-${entry.runner.slug}`,
      runnerSlug: entry.runner.slug,
      centerX: Math.min(WHOLE_LOOP_FRACTION, computed.fraction) * viewBoxWidth,
      centerY: geometry.yAt(computed.fraction),
      initials: fallback.initials,
      backgroundColor: fallback.backgroundColor,
      photoUrl: avatar.kind === 'photo' ? avatar.url : null,
    });
  }
  return pastilles;
}
