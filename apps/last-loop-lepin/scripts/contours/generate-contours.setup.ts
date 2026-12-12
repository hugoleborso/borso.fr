import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import {
  blurGrid,
  buildContourSet,
  decodePng,
  downsampleGrid,
  mosaicElevation,
  type PlacedTile,
  type TileFrame,
} from './contours.utils';

const TERRARIUM_TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const OUTPUT_PATH = path.resolve('site/src/assets/lepin-contours.json');
const ZOOM = 15;
const FIRST_TILE_COLUMN = 16_909;
const LAST_TILE_COLUMN = 16_914;
const FIRST_TILE_ROW = 11_715;
const LAST_TILE_ROW = 11_722;
const TILE_SIZE_PIXELS = 256;
const PIXELS_PER_CELL = 2;
const BLUR_SIGMA_CELLS = 2;
const MINOR_STEP_METERS = 10;
const MAJOR_EVERY_METERS = 50;
const LAKE_SURFACE_METERS = 370.6;
const TOLERANCE_CELLS = 0.6;
const MINIMUM_POINTS = 4;

const FRAME: TileFrame = {
  zoom: ZOOM,
  firstTileColumn: FIRST_TILE_COLUMN,
  firstTileRow: FIRST_TILE_ROW,
  tileSizePixels: TILE_SIZE_PIXELS,
  pixelsPerCell: PIXELS_PER_CELL,
};

function listRange(first: number, last: number): readonly number[] {
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
}

async function fetchTile(tileColumn: number, tileRow: number): Promise<PlacedTile> {
  const url = `${TERRARIUM_TILE_URL}/${ZOOM}/${tileColumn}/${tileRow}.png`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Terrarium tile ${url} answered ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { tileColumn, tileRow, image: decodePng(bytes, (compressed) => inflateSync(compressed)) };
}

const tiles = await Promise.all(
  listRange(FIRST_TILE_COLUMN, LAST_TILE_COLUMN).flatMap((tileColumn) =>
    listRange(FIRST_TILE_ROW, LAST_TILE_ROW).map((tileRow) => fetchTile(tileColumn, tileRow)),
  ),
);
const grid = blurGrid(
  downsampleGrid(mosaicElevation(tiles, TILE_SIZE_PIXELS), PIXELS_PER_CELL),
  BLUR_SIGMA_CELLS,
);
const contours = buildContourSet(grid, {
  minorStepMeters: MINOR_STEP_METERS,
  majorEveryMeters: MAJOR_EVERY_METERS,
  lakeSurfaceMeters: LAKE_SURFACE_METERS,
  toleranceCells: TOLERANCE_CELLS,
  minimumPoints: MINIMUM_POINTS,
  frame: FRAME,
});
await writeFile(OUTPUT_PATH, `${JSON.stringify(contours)}\n`);
process.stdout.write(
  `${OUTPUT_PATH}: ${contours.minor.length} minor, ${contours.major.length} major, ${contours.lake.length} lake\n`,
);
