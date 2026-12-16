import type { LatLngDto } from '../../lib/race.types';

export type BasemapId = 'topo' | 'photo' | 'plan';

export const BASEMAP_IDS: readonly BasemapId[] = ['topo', 'photo', 'plan'];

export const BASEMAP_STORAGE_KEY = 'lastloop.basemap';

export interface TileSource {
  readonly urlTemplate: string;
  readonly maxNativeZoom: number;
}

export interface TileCoordinates {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface BasemapStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}

export type CoordinatePair = [number, number];

export type CoordinateBounds = [CoordinatePair, CoordinatePair];

const DEFAULT_BASEMAP: BasemapId = 'topo';
const IGN_WMTS_URL = 'https://data.geopf.fr/wmts';
const IGN_MAXIMUM_NATIVE_ZOOM = 19;
const THUMBNAIL_ZOOM = 15;
const DEGREES_PER_TURN = 360;
const DEGREES_PER_HALF_TURN = 180;
const TILE_GRID_BASE = 2;
const HALF = 0.5;

export function buildIgnTileUrlTemplate(layer: string, format: string): string {
  const query = new URLSearchParams({
    SERVICE: 'WMTS',
    REQUEST: 'GetTile',
    VERSION: '1.0.0',
    LAYER: layer,
    STYLE: 'normal',
    TILEMATRIXSET: 'PM',
    FORMAT: format,
  });
  return `${IGN_WMTS_URL}?${query.toString()}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
}

const TILE_SOURCE_BY_BASEMAP: Readonly<Record<BasemapId, TileSource | null>> = {
  topo: null,
  photo: {
    urlTemplate: buildIgnTileUrlTemplate('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg'),
    maxNativeZoom: IGN_MAXIMUM_NATIVE_ZOOM,
  },
  plan: {
    urlTemplate: buildIgnTileUrlTemplate('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png'),
    maxNativeZoom: IGN_MAXIMUM_NATIVE_ZOOM,
  },
};

const IGN_OVERLAY_MAXIMUM_NATIVE_ZOOM = 18;

export interface ClassedTileSource extends TileSource {
  readonly className: string;
}

export const TOPO_FALLBACK_TILE_SOURCES: readonly ClassedTileSource[] = [
  {
    urlTemplate: buildIgnTileUrlTemplate('HYDROGRAPHY.HYDROGRAPHY', 'image/png'),
    maxNativeZoom: IGN_OVERLAY_MAXIMUM_NATIVE_ZOOM,
    className: 'water-tiles',
  },
  {
    urlTemplate: buildIgnTileUrlTemplate('ELEVATION.CONTOUR.LINE', 'image/png'),
    maxNativeZoom: IGN_OVERLAY_MAXIMUM_NATIVE_ZOOM,
    className: 'contour-tiles',
  },
];

// @FollowsBlueprint utils-geometry
export function selectTileSource(basemap: BasemapId): TileSource | null {
  return TILE_SOURCE_BY_BASEMAP[basemap];
}

export function tileCoordinatesAt(position: LatLngDto, zoom: number): TileCoordinates {
  const tileCount = TILE_GRID_BASE ** zoom;
  const latitudeRadians = (position.lat * Math.PI) / DEGREES_PER_HALF_TURN;
  const mercatorRow = (1 - Math.asinh(Math.tan(latitudeRadians)) / Math.PI) * HALF * tileCount;
  const mercatorColumn = ((position.lng + DEGREES_PER_HALF_TURN) / DEGREES_PER_TURN) * tileCount;
  return { x: Math.floor(mercatorColumn), y: Math.floor(mercatorRow), z: zoom };
}

export function fillTileUrl(urlTemplate: string, coordinates: TileCoordinates): string {
  return urlTemplate
    .replace('{x}', String(coordinates.x))
    .replace('{y}', String(coordinates.y))
    .replace('{z}', String(coordinates.z));
}

export function selectThumbnailUrl(basemap: BasemapId, position: LatLngDto): string | null {
  const source = selectTileSource(basemap);
  if (source === null) return null;
  return fillTileUrl(source.urlTemplate, tileCoordinatesAt(position, THUMBNAIL_ZOOM));
}

export function pairCoordinates(flatLine: readonly number[]): CoordinatePair[] {
  const pairs: CoordinatePair[] = [];
  let pendingLatitude: number | null = null;
  for (const value of flatLine) {
    if (pendingLatitude === null) {
      pendingLatitude = value;
      continue;
    }
    pairs.push([pendingLatitude, value]);
    pendingLatitude = null;
  }
  return pairs;
}

export function measureLinesBounds(
  flatLines: readonly (readonly number[])[],
): CoordinateBounds | null {
  const [first, ...rest] = flatLines.flatMap(pairCoordinates);
  if (first === undefined) return null;
  return rest.reduce<CoordinateBounds>(
    ([[south, west], [north, east]], [latitude, longitude]) => [
      [Math.min(south, latitude), Math.min(west, longitude)],
      [Math.max(north, latitude), Math.max(east, longitude)],
    ],
    [first, first],
  );
}

export function parseBasemap(candidate: string | null): BasemapId {
  return BASEMAP_IDS.find((basemap) => basemap === candidate) ?? DEFAULT_BASEMAP;
}

// @FollowsBlueprint injected-storage-slice
export function readSavedBasemap(storage: BasemapStorage): BasemapId {
  return parseBasemap(storage.getItem(BASEMAP_STORAGE_KEY));
}

export function writeSavedBasemap(storage: BasemapStorage, basemap: BasemapId): void {
  storage.setItem(BASEMAP_STORAGE_KEY, basemap);
}
