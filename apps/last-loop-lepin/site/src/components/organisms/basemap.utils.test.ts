import { describe, expect, it } from 'vitest';
import {
  BASEMAP_STORAGE_KEY,
  type BasemapStorage,
  buildIgnTileUrlTemplate,
  fillTileUrl,
  measureLinesBounds,
  pairCoordinates,
  parseBasemap,
  readSavedBasemap,
  selectThumbnailUrl,
  selectTileSource,
  tileCoordinatesAt,
  writeSavedBasemap,
} from './basemap.utils';

const LEPIN_START = { lat: 45.537203, lng: 5.803188 };

function buildStorage(initial: Record<string, string> = {}): BasemapStorage & {
  readonly storedPairs: Map<string, string>;
} {
  const storedPairs = new Map(Object.entries(initial));
  return {
    storedPairs,
    getItem: (key) => storedPairs.get(key) ?? null,
    setItem: (key, value) => {
      storedPairs.set(key, value);
    },
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildIgnTileUrlTemplate', () => {
  it('asks the IGN WMTS for one tile of the layer, keeping the Leaflet placeholders readable', () => {
    expect(buildIgnTileUrlTemplate('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg')).toBe(
      'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image%2Fjpeg&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
    );
  });
});

describe('selectTileSource', () => {
  it('draws the topo view from the bundled contours, with no tile server', () => {
    expect(selectTileSource('topo')).toBeNull();
  });

  it('serves the photo view from the IGN orthophotos in JPEG', () => {
    expect(selectTileSource('photo')).toEqual({
      urlTemplate: buildIgnTileUrlTemplate('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg'),
      maxNativeZoom: 19,
    });
  });

  it('serves the plan view from the IGN Plan v2 in PNG', () => {
    expect(selectTileSource('plan')).toEqual({
      urlTemplate: buildIgnTileUrlTemplate('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png'),
      maxNativeZoom: 19,
    });
  });
});

describe('tileCoordinatesAt', () => {
  it('finds the zoom 15 tile that holds the Lépin start, inside the canvas tile range', () => {
    expect(tileCoordinatesAt(LEPIN_START, 15)).toEqual({ x: 16_912, y: 11_717, z: 15 });
  });

  it('puts the null island in the south-east tile of the four at zoom 1', () => {
    expect(tileCoordinatesAt({ lat: 0, lng: 0 }, 1)).toEqual({ x: 1, y: 1, z: 1 });
  });

  it('puts the north-west corner of the world in the first tile', () => {
    expect(tileCoordinatesAt({ lat: 85, lng: -180 }, 3)).toEqual({ x: 0, y: 0, z: 3 });
  });
});

describe('fillTileUrl', () => {
  it('replaces each placeholder with its coordinate', () => {
    expect(fillTileUrl('t/{z}/{x}/{y}', { x: 3, y: 4, z: 5 })).toBe('t/5/3/4');
  });
});

describe('selectThumbnailUrl', () => {
  it('has no thumbnail tile for the topo view', () => {
    expect(selectThumbnailUrl('topo', LEPIN_START)).toBeNull();
  });

  it('points the plan thumbnail at the zoom 15 tile over the start', () => {
    expect(selectThumbnailUrl('plan', LEPIN_START)).toBe(
      'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image%2Fpng&TILEMATRIX=15&TILEROW=11717&TILECOL=16912',
    );
  });
});

describe('measureLinesBounds', () => {
  it('spans the southmost, westmost, northmost and eastmost points of every line', () => {
    expect(
      measureLinesBounds([
        [45.52, 5.8, 45.56, 5.77],
        [45.49, 5.83, 45.53, 5.79],
      ]),
    ).toEqual([
      [45.49, 5.77],
      [45.56, 5.83],
    ]);
  });

  it('bounds a single point by itself', () => {
    expect(measureLinesBounds([[45.5, 5.8]])).toEqual([
      [45.5, 5.8],
      [45.5, 5.8],
    ]);
  });

  it('has no bounds without a point', () => {
    expect(measureLinesBounds([[], [45.5]])).toBeNull();
  });
});

describe('pairCoordinates', () => {
  it('pairs a flat latitude, longitude list into points', () => {
    expect(pairCoordinates([45.5, 5.8, 45.6, 5.9])).toEqual([
      [45.5, 5.8],
      [45.6, 5.9],
    ]);
  });

  it('drops a trailing latitude with no longitude', () => {
    expect(pairCoordinates([45.5, 5.8, 45.6])).toEqual([[45.5, 5.8]]);
  });

  it('returns no point for an empty line', () => {
    expect(pairCoordinates([])).toEqual([]);
  });
});

describe('parseBasemap', () => {
  it.each(['topo', 'photo', 'plan'] as const)('keeps %s', (basemap) => {
    expect(parseBasemap(basemap)).toBe(basemap);
  });

  it('falls back to the topo view for nothing saved', () => {
    expect(parseBasemap(null)).toBe('topo');
  });

  it('falls back to the topo view for the retired dark basemap', () => {
    expect(parseBasemap('esri-dark')).toBe('topo');
  });
});

describe('readSavedBasemap', () => {
  it('reads the topo view when nothing is saved', () => {
    expect(readSavedBasemap(buildStorage())).toBe('topo');
  });

  it('reads the saved basemap under its key', () => {
    expect(readSavedBasemap(buildStorage({ [BASEMAP_STORAGE_KEY]: 'photo' }))).toBe('photo');
  });
});

describe('writeSavedBasemap', () => {
  it('saves the basemap under the lastloop.basemap key', () => {
    const storage = buildStorage();
    writeSavedBasemap(storage, 'plan');
    expect(storage.storedPairs.get('lastloop.basemap')).toBe('plan');
  });
});
