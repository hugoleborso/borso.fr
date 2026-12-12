import { describe, expect, it } from 'vitest';
import {
  locateDistanceOnTrack,
  orderStationPassages,
  orderStationsAlongTrack,
  selectNextStation,
} from './station-passage.core';

const LAKE = { id: 'lake', name: 'Lac', distanceMeters: 1_500 };
const CHAPEL = { id: 'chapel', name: 'Chapelle', distanceMeters: 3_200 };
const SUMMIT = { id: 'summit', name: 'Sommet', distanceMeters: 4_800 };
const ALSO_AT_SUMMIT = { id: 'cairn', name: 'Cairn', distanceMeters: 4_800 };
const STATIONS = [SUMMIT, LAKE, CHAPEL];

// @FollowsBlueprint test-pure-unit
describe('orderStationsAlongTrack', () => {
  it('orders stations by distance, then by id when two share a distance', () => {
    expect(orderStationsAlongTrack([SUMMIT, LAKE, ALSO_AT_SUMMIT, CHAPEL])).toEqual([
      LAKE,
      CHAPEL,
      ALSO_AT_SUMMIT,
      SUMMIT,
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('orderStationPassages', () => {
  it('orders passages by loop, then by the distance of their station', () => {
    const passages = [
      { stationId: 'lake', loopIndex: 2 },
      { stationId: 'summit', loopIndex: 1 },
      { stationId: 'chapel', loopIndex: 1 },
      { stationId: 'lake', loopIndex: 1 },
    ];
    expect(orderStationPassages(passages, STATIONS)).toEqual([
      { stationId: 'lake', loopIndex: 1 },
      { stationId: 'chapel', loopIndex: 1 },
      { stationId: 'summit', loopIndex: 1 },
      { stationId: 'lake', loopIndex: 2 },
    ]);
  });

  it('puts a passage at a station no longer listed after the listed ones of its loop', () => {
    const passages = [
      { stationId: 'removed', loopIndex: 1 },
      { stationId: 'summit', loopIndex: 1 },
    ];
    expect(orderStationPassages(passages, STATIONS)).toEqual([
      { stationId: 'summit', loopIndex: 1 },
      { stationId: 'removed', loopIndex: 1 },
    ]);
  });

  it('breaks a tie on distance by the station id', () => {
    const passages = [
      { stationId: 'summit', loopIndex: 1 },
      { stationId: 'cairn', loopIndex: 1 },
      { stationId: 'old-b', loopIndex: 1 },
      { stationId: 'old-a', loopIndex: 1 },
    ];
    expect(orderStationPassages(passages, [SUMMIT, ALSO_AT_SUMMIT])).toEqual([
      { stationId: 'cairn', loopIndex: 1 },
      { stationId: 'summit', loopIndex: 1 },
      { stationId: 'old-a', loopIndex: 1 },
      { stationId: 'old-b', loopIndex: 1 },
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectNextStation', () => {
  it('has no next station when the edition has none', () => {
    expect(selectNextStation([], null)).toBeNull();
  });

  it('starts at the first station of loop 1 before any passage', () => {
    expect(selectNextStation(STATIONS, null)).toEqual({ loopIndex: 1, station: LAKE });
  });

  it('moves to the following station of the same loop', () => {
    expect(selectNextStation(STATIONS, { stationId: 'lake', loopIndex: 3 })).toEqual({
      loopIndex: 3,
      station: CHAPEL,
    });
  });

  it('wraps to the first station of the next loop after the last station', () => {
    expect(selectNextStation(STATIONS, { stationId: 'summit', loopIndex: 3 })).toEqual({
      loopIndex: 4,
      station: LAKE,
    });
  });

  it('wraps to the next loop when the last station passed is no longer listed', () => {
    expect(selectNextStation(STATIONS, { stationId: 'removed', loopIndex: 2 })).toEqual({
      loopIndex: 3,
      station: LAKE,
    });
  });
});

const START = { lat: 45.55, lng: 5.78 };
const NORTH = { lat: 45.56, lng: 5.78 };
const NORTH_EAST = { lat: 45.56, lng: 5.79 };

// @FollowsBlueprint test-pure-unit
describe('locateDistanceOnTrack', () => {
  it('has no position on an empty track', () => {
    expect(locateDistanceOnTrack([], 100)).toBeNull();
  });

  it('places distance zero on the start', () => {
    expect(locateDistanceOnTrack([START, NORTH], 0)).toEqual(START);
  });

  it('interpolates inside the segment that holds the distance', () => {
    const position = locateDistanceOnTrack([START, NORTH, NORTH_EAST], 556);
    expect(position?.lat).toBeCloseTo(45.555, 3);
    expect(position?.lng).toBeCloseTo(5.78, 5);
  });

  it('reaches the second segment once the first is travelled', () => {
    const position = locateDistanceOnTrack([START, NORTH, NORTH_EAST], 1_112 + 390);
    expect(position?.lat).toBeCloseTo(45.56, 4);
    expect(position?.lng).toBeCloseTo(5.785, 3);
  });

  it('skips a repeated point without dividing by zero', () => {
    expect(locateDistanceOnTrack([START, START, NORTH], 0)).toEqual(START);
  });

  it('stops on the last point when the distance is past the end of the track', () => {
    expect(locateDistanceOnTrack([START, NORTH], 99_999)).toEqual(NORTH);
  });
});
