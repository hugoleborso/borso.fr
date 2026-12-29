import { MAXIMUM_STATIONS } from '@domain/registration-limits.core';
import { describe, expect, it } from 'vitest';
import type { StationDto } from '../../lib/race.types';
import {
  isStationListFull,
  addStation,
  buildStationCode,
  buildStationId,
  formatStationKilometres,
  parseKilometres,
  removeStation,
  sortStationsByDistance,
} from './station-list.utils';

const LAKE: StationDto = { id: 'plage', name: 'Plage', distanceMeters: 2_100 };
const CHURCH: StationDto = { id: 'eglise', name: 'Église', distanceMeters: 4_800 };

// @FollowsBlueprint test-pure-unit
describe('parseKilometres', () => {
  it('reads a comma or a dot as the decimal separator and gives metres', () => {
    expect(parseKilometres('3,2')).toBe(3_200);
    expect(parseKilometres(' 3.25 ')).toBe(3_250);
    expect(parseKilometres('6')).toBe(6_000);
  });

  it('refuses anything that is not a distance', () => {
    expect(parseKilometres('')).toBeNull();
    expect(parseKilometres('-1')).toBeNull();
    expect(parseKilometres('3 km')).toBeNull();
  });
});

describe('formatStationKilometres', () => {
  it('shows the distance in kilometres in the reader locale', () => {
    expect(formatStationKilometres(3_250, 'fr')).toBe('3,25');
    expect(formatStationKilometres(6_000, 'en')).toBe('6');
    expect(formatStationKilometres(3_256, 'en')).toBe('3.26');
  });
});

describe('buildStationId', () => {
  it('builds a slug without accents from the name', () => {
    expect(buildStationId('Église Saint-Pierre', [])).toBe('eglise-saint-pierre');
  });

  it('numbers a name already taken', () => {
    expect(buildStationId('Plage', ['plage'])).toBe('plage-2');
    expect(buildStationId('Plage', ['plage', 'plage-2'])).toBe('plage-3');
  });

  it('falls back to a generic id for a name with no letter or digit', () => {
    expect(buildStationId('***', [])).toBe('poste');
  });
});

describe('sortStationsByDistance', () => {
  it('orders the stations along the loop', () => {
    expect(sortStationsByDistance([CHURCH, LAKE])).toEqual([LAKE, CHURCH]);
  });
});

describe('addStation', () => {
  it('keeps the id of a long name within what the server takes, its number included', () => {
    const name = 'a'.repeat(80);
    const first = addStation([], { name, kilometres: '1' }) ?? [];
    const both = addStation(first, { name, kilometres: '2' }) ?? [];
    expect(both.map((station) => station.id)).toEqual(['a'.repeat(40), `${'a'.repeat(38)}-2`]);
  });

  it('adds a station at its place along the loop', () => {
    expect(addStation([CHURCH], { name: ' Plage ', kilometres: '2,1' })).toEqual([LAKE, CHURCH]);
  });

  it('numbers a station named like one already on the loop', () => {
    expect(addStation([LAKE], { name: 'Plage', kilometres: '5' })).toEqual([
      LAKE,
      { id: 'plage-2', name: 'Plage', distanceMeters: 5_000 },
    ]);
  });

  it('refuses a draft without a name or with a distance it cannot read', () => {
    expect(addStation([LAKE], { name: '  ', kilometres: '1' })).toBeNull();
    expect(addStation([LAKE], { name: 'Pont', kilometres: 'far' })).toBeNull();
    expect(addStation([], { name: 'Pont', kilometres: '100' })).toHaveLength(1);
    expect(addStation([], { name: 'Pont', kilometres: '100,1' })).toBeNull();
  });
});

describe('removeStation', () => {
  it('drops the station with that id only', () => {
    expect(removeStation([LAKE, CHURCH], 'plage')).toEqual([CHURCH]);
  });
});

describe('buildStationCode', () => {
  it('numbers the stations from P1', () => {
    expect(buildStationCode(0)).toBe('P1');
    expect(buildStationCode(4)).toBe('P5');
  });
});

describe('isStationListFull', () => {
  it('is full at the last station allowed', () => {
    const stations = Array.from({ length: MAXIMUM_STATIONS }, () => LAKE);
    expect(isStationListFull(stations)).toBe(true);
    expect(isStationListFull(stations.slice(1))).toBe(false);
  });
});
