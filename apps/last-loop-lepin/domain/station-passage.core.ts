import { haversineDistanceMeters, type LatLng } from './haversine.core';

export interface StationOnTrack {
  readonly id: string;
  readonly distanceMeters: number;
}

export interface PassageAtStation {
  readonly stationId: string;
  readonly loopIndex: number;
}

export interface NextStation<Station extends StationOnTrack> {
  readonly loopIndex: number;
  readonly station: Station;
}

const FIRST_LOOP_INDEX = 1;

function compareStationsAlongTrack(left: StationOnTrack, right: StationOnTrack): number {
  if (left.distanceMeters !== right.distanceMeters) {
    return left.distanceMeters - right.distanceMeters;
  }
  return left.id.localeCompare(right.id);
}

export function orderStationsAlongTrack<Station extends StationOnTrack>(
  stations: readonly Station[],
): readonly Station[] {
  return [...stations].sort(compareStationsAlongTrack);
}

// @FollowsBlueprint core-decision
export function orderStationPassages<Passage extends PassageAtStation>(
  passages: readonly Passage[],
  stations: readonly StationOnTrack[],
): readonly Passage[] {
  const distanceByStationId = new Map(
    stations.map((station) => [station.id, station.distanceMeters]),
  );
  const distanceOf = (passage: Passage): number =>
    distanceByStationId.get(passage.stationId) ?? Number.POSITIVE_INFINITY;
  return [...passages].sort((left, right) => {
    if (left.loopIndex !== right.loopIndex) return left.loopIndex - right.loopIndex;
    const leftDistance = distanceOf(left);
    const rightDistance = distanceOf(right);
    if (leftDistance !== rightDistance) return leftDistance - rightDistance;
    return left.stationId.localeCompare(right.stationId);
  });
}

// @FollowsBlueprint core-decision
export function selectNextStation<Station extends StationOnTrack>(
  stations: readonly Station[],
  lastPassage: PassageAtStation | null,
): NextStation<Station> | null {
  const ordered = orderStationsAlongTrack(stations);
  const first = ordered[0];
  if (first === undefined) return null;
  if (lastPassage === null) return { loopIndex: FIRST_LOOP_INDEX, station: first };
  const lastPosition = ordered.findIndex((station) => station.id === lastPassage.stationId);
  const following = lastPosition === -1 ? undefined : ordered[lastPosition + 1];
  if (following === undefined) return { loopIndex: lastPassage.loopIndex + 1, station: first };
  return { loopIndex: lastPassage.loopIndex, station: following };
}

function interpolate(origin: LatLng, destination: LatLng, fraction: number): LatLng {
  return {
    lat: origin.lat + (destination.lat - origin.lat) * fraction,
    lng: origin.lng + (destination.lng - origin.lng) * fraction,
  };
}

// @FollowsBlueprint core-decision
export function locateDistanceOnTrack(
  points: readonly LatLng[],
  distanceMeters: number,
): LatLng | null {
  const start = points[0];
  if (start === undefined) return null;
  let travelledMeters = 0;
  let previous = start;
  for (const point of points) {
    const segmentMeters = haversineDistanceMeters(previous, point);
    // Stryker disable next-line EqualityOperator: equivalent mutant, a distance that ends exactly on a point interpolates to that point here, and with > the next segment starts on it at fraction 0, or the loop ends on it.
    if (travelledMeters + segmentMeters >= distanceMeters) {
      const remainingMeters = Math.max(0, distanceMeters - travelledMeters);
      return interpolate(
        previous,
        point,
        segmentMeters === 0 ? 0 : remainingMeters / segmentMeters,
      );
    }
    travelledMeters += segmentMeters;
    previous = point;
  }
  return previous;
}
