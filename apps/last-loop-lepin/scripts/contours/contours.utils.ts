export interface DecodedImage {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly pixels: Uint8Array;
}

export interface ElevationGrid {
  readonly width: number;
  readonly height: number;
  readonly values: Float64Array;
}

export interface GridPoint {
  readonly column: number;
  readonly row: number;
}

export interface Isoline {
  readonly points: readonly GridPoint[];
  readonly isClosed: boolean;
}

export interface PlacedTile {
  readonly tileColumn: number;
  readonly tileRow: number;
  readonly image: DecodedImage;
}

export interface TileFrame {
  readonly zoom: number;
  readonly firstTileColumn: number;
  readonly firstTileRow: number;
  readonly tileSizePixels: number;
  readonly pixelsPerCell: number;
}

export interface ContourOptions {
  readonly minorStepMeters: number;
  readonly majorEveryMeters: number;
  readonly lakeSurfaceMeters: number;
  readonly toleranceCells: number;
  readonly minimumPoints: number;
  readonly frame: TileFrame;
}

export type LatLngPair = readonly [number, number];

export type FlatLine = readonly number[];

export interface ContourSet {
  readonly minor: readonly FlatLine[];
  readonly major: readonly FlatLine[];
  readonly lake: readonly FlatLine[];
}

export type PngDecodeFailure =
  | 'not-a-png'
  | 'unsupported-format'
  | 'unsupported-filter'
  | 'missing-header';

export class PngDecodeError extends Error {
  readonly reason: PngDecodeFailure;

  constructor(reason: PngDecodeFailure) {
    super(`PNG cannot be decoded: ${reason}`);
    this.name = 'PngDecodeError';
    this.reason = reason;
  }
}

const PNG_SIGNATURE: readonly number[] = Array.from('\u0089PNG\r\n\u001A\n', (character) =>
  character.charCodeAt(0),
);
const UINT32_BYTES = 4;
const CHUNK_LENGTH_BYTES = UINT32_BYTES;
const CHUNK_TYPE_BYTES = UINT32_BYTES;
const CHUNK_CRC_BYTES = UINT32_BYTES;
const HEADER_WIDTH_OFFSET = 0;
const HEADER_HEIGHT_OFFSET = UINT32_BYTES;
const HEADER_BIT_DEPTH_OFFSET = 8;
const HEADER_COLOUR_TYPE_OFFSET = 9;
const HEADER_INTERLACE_OFFSET = 12;
const SUPPORTED_BIT_DEPTH = 8;
const NOT_INTERLACED = 0;
const COLOUR_TYPE_RGB = 2;
const COLOUR_TYPE_RGBA = 6;
const RGB_CHANNELS = 3;
const RGBA_CHANNELS = 4;
const CHANNELS_BY_COLOUR_TYPE: ReadonlyMap<number, number> = new Map([
  [COLOUR_TYPE_RGB, RGB_CHANNELS],
  [COLOUR_TYPE_RGBA, RGBA_CHANNELS],
]);
const GREEN_OFFSET = 1;
const BLUE_OFFSET = 2;
const BYTE_VALUES = 256;
const TERRARIUM_OFFSET_METERS = 32_768;
const GAUSSIAN_REACH_IN_SIGMAS = 3;
const LEVEL_NUDGE_METERS = 0.01;
const COORDINATE_DECIMALS = 5;
const DECIMAL_BASE = 10;
const HALF = 0.5;
const DEGREES_PER_TURN = 360;
const DEGREES_PER_HALF_TURN = 180;
const MINIMUM_SIMPLIFIABLE_POINTS = 3;
const SMALLEST_RING_CROSSINGS = 4;
const CORNER_BIT_BASE = 2;
const PAD_CELLS = 1;

type Inflate = (compressed: Uint8Array) => Uint8Array;

type ScanlineFilter = 'none' | 'sub' | 'up' | 'average' | 'paeth';

const SCANLINE_FILTERS: readonly ScanlineFilter[] = ['none', 'sub', 'up', 'average', 'paeth'];

interface Neighbourhood {
  readonly left: number;
  readonly above: number;
  readonly aboveLeft: number;
}

interface PngHeader {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
}

function readChunkType(view: DataView, offset: number): string {
  return String.fromCodePoint(
    ...Array.from({ length: CHUNK_TYPE_BYTES }, (_, index) => view.getUint8(offset + index)),
  );
}

function hasPngSignature(bytes: Uint8Array): boolean {
  return PNG_SIGNATURE.every((expected, index) => bytes.at(index) === expected);
}

function readHeader(view: DataView): PngHeader {
  const bitDepth = view.getUint8(HEADER_BIT_DEPTH_OFFSET);
  const channels = CHANNELS_BY_COLOUR_TYPE.get(view.getUint8(HEADER_COLOUR_TYPE_OFFSET));
  const interlace = view.getUint8(HEADER_INTERLACE_OFFSET);
  if (channels === undefined || bitDepth !== SUPPORTED_BIT_DEPTH || interlace !== NOT_INTERLACED) {
    throw new PngDecodeError('unsupported-format');
  }
  return {
    width: view.getUint32(HEADER_WIDTH_OFFSET),
    height: view.getUint32(HEADER_HEIGHT_OFFSET),
    channels,
  };
}

function concatenate(parts: readonly Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

function paethPredictor({ left, above, aboveLeft }: Neighbourhood): number {
  const estimate = left + above - aboveLeft;
  const distanceToLeft = Math.abs(estimate - left);
  const distanceToAbove = Math.abs(estimate - above);
  const distanceToAboveLeft = Math.abs(estimate - aboveLeft);
  // Stryker disable next-line EqualityOperator: equivalent mutant, a tie between distinct left and above bytes puts the estimate exactly on the above-left byte, which then wins either way.
  const isLeftNoFartherThanAbove = distanceToLeft <= distanceToAbove;
  if (isLeftNoFartherThanAbove && distanceToLeft <= distanceToAboveLeft) return left;
  if (distanceToAbove <= distanceToAboveLeft) return above;
  return aboveLeft;
}

const PREDICTOR_BY_FILTER: Readonly<
  Record<ScanlineFilter, (neighbourhood: Neighbourhood) => number>
> = {
  none: () => 0,
  sub: ({ left }) => left,
  up: ({ above }) => above,
  average: ({ left, above }) => Math.floor((left + above) * HALF),
  paeth: paethPredictor,
};

function readScanlineFilter(code: number): ScanlineFilter {
  const filter = SCANLINE_FILTERS.find((_, index) => index === code);
  if (filter === undefined) throw new PngDecodeError('unsupported-filter');
  return filter;
}

function unfilterScanlines(filtered: Uint8Array, header: PngHeader): Uint8Array {
  const rowBytes = header.width * header.channels;
  const pixels = new Uint8Array(rowBytes * header.height);
  const source = new DataView(filtered.buffer, filtered.byteOffset, filtered.byteLength);
  const target = new DataView(pixels.buffer);
  for (let row = 0; row < header.height; row++) {
    const sourceStart = row * (rowBytes + 1);
    const predict = PREDICTOR_BY_FILTER[readScanlineFilter(source.getUint8(sourceStart))];
    const targetStart = row * rowBytes;
    for (let position = 0; position < rowBytes; position++) {
      const hasLeft = position >= header.channels;
      const hasAbove = row > 0;
      const leftIndex = targetStart + position - header.channels;
      const neighbourhood: Neighbourhood = {
        left: hasLeft ? target.getUint8(leftIndex) : 0,
        above: hasAbove ? target.getUint8(targetStart - rowBytes + position) : 0,
        aboveLeft: hasLeft && hasAbove ? target.getUint8(leftIndex - rowBytes) : 0,
      };
      const raw = source.getUint8(sourceStart + 1 + position);
      target.setUint8(targetStart + position, (raw + predict(neighbourhood)) % BYTE_VALUES);
    }
  }
  return pixels;
}

// @FollowsBlueprint core-parser-named-error
export function decodePng(bytes: Uint8Array, inflate: Inflate): DecodedImage {
  if (!hasPngSignature(bytes)) throw new PngDecodeError('not-a-png');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let header: PngHeader | null = null;
  const compressedParts: Uint8Array[] = [];
  let offset = PNG_SIGNATURE.length;
  while (offset < bytes.length) {
    const length = view.getUint32(offset);
    const type = readChunkType(view, offset + CHUNK_LENGTH_BYTES);
    const dataStart = offset + CHUNK_LENGTH_BYTES + CHUNK_TYPE_BYTES;
    const data = bytes.subarray(dataStart, dataStart + length);
    if (type === 'IHDR') header = readHeader(new DataView(data.buffer, data.byteOffset, length));
    if (type === 'IDAT') compressedParts.push(data);
    offset = dataStart + length + CHUNK_CRC_BYTES;
  }
  if (header === null) throw new PngDecodeError('missing-header');
  const pixels = unfilterScanlines(inflate(concatenate(compressedParts)), header);
  return { width: header.width, height: header.height, channels: header.channels, pixels };
}

export function terrariumElevationMeters(red: number, green: number, blue: number): number {
  return red * BYTE_VALUES + green + blue / BYTE_VALUES - TERRARIUM_OFFSET_METERS;
}

export function readElevation(grid: ElevationGrid, row: number, column: number): number {
  return grid.values.at(row * grid.width + column) ?? Number.NaN;
}

export function mosaicElevation(
  tiles: readonly PlacedTile[],
  tileSizePixels: number,
): ElevationGrid {
  const tileColumns = new Set(tiles.map((tile) => tile.tileColumn));
  const tileRows = new Set(tiles.map((tile) => tile.tileRow));
  const firstColumn = Math.min(...tileColumns);
  const firstRow = Math.min(...tileRows);
  const width = tileColumns.size * tileSizePixels;
  const height = tileRows.size * tileSizePixels;
  const values = new Float64Array(width * height);
  for (const tile of tiles) {
    const pixels = new DataView(tile.image.pixels.buffer);
    const columnOffset = (tile.tileColumn - firstColumn) * tileSizePixels;
    const rowOffset = (tile.tileRow - firstRow) * tileSizePixels;
    for (let row = 0; row < tileSizePixels; row++) {
      for (let column = 0; column < tileSizePixels; column++) {
        const pixelStart = (row * tileSizePixels + column) * tile.image.channels;
        values[(rowOffset + row) * width + columnOffset + column] = terrariumElevationMeters(
          pixels.getUint8(pixelStart),
          pixels.getUint8(pixelStart + GREEN_OFFSET),
          pixels.getUint8(pixelStart + BLUE_OFFSET),
        );
      }
    }
  }
  return { width, height, values };
}

function buildGrid(
  width: number,
  height: number,
  valueAt: (row: number, column: number) => number,
): ElevationGrid {
  const values = Float64Array.from({ length: width * height }, (_, index) =>
    valueAt(Math.floor(index / width), index % width),
  );
  return { width, height, values };
}

export function downsampleGrid(grid: ElevationGrid, factor: number): ElevationGrid {
  const offsets = Array.from({ length: factor }, (_, offset) => offset);
  return buildGrid(
    Math.floor(grid.width / factor),
    Math.floor(grid.height / factor),
    (row, column) =>
      offsets.reduce(
        (sum, blockRow) =>
          offsets.reduce(
            (rowSum, blockColumn) =>
              rowSum + readElevation(grid, row * factor + blockRow, column * factor + blockColumn),
            sum,
          ),
        0,
      ) /
      (factor * factor),
  );
}

export function gaussianKernel(sigma: number): readonly number[] {
  const reach = Math.ceil(GAUSSIAN_REACH_IN_SIGMAS * sigma);
  const weights = Array.from({ length: reach + 1 + reach }, (_, index) =>
    Math.exp(-((index - reach) ** CORNER_BIT_BASE) / (CORNER_BIT_BASE * sigma * sigma)),
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

function clampIndex(index: number, size: number): number {
  return Math.min(size - 1, Math.max(0, index));
}

export type BlurAxis = 'rows' | 'columns';

export function blurAlong(
  grid: ElevationGrid,
  kernel: readonly number[],
  axis: BlurAxis,
): ElevationGrid {
  const reach = (kernel.length - 1) * HALF;
  return buildGrid(grid.width, grid.height, (row, column) =>
    kernel.reduce((sum, weight, index) => {
      const shift = index - reach;
      const sourceRow =
        // Stryker disable next-line ArithmeticOperator: equivalent mutant, the kernel is symmetric, so reading it backwards weighs every neighbour the same.
        axis === 'rows' ? row : clampIndex(row + shift, grid.height);
      const sourceColumn =
        // Stryker disable next-line ArithmeticOperator: equivalent mutant, the kernel is symmetric, so reading it backwards weighs every neighbour the same.
        axis === 'rows' ? clampIndex(column + shift, grid.width) : column;
      return sum + weight * readElevation(grid, sourceRow, sourceColumn);
    }, 0),
  );
}

export function blurGrid(grid: ElevationGrid, sigma: number): ElevationGrid {
  const kernel = gaussianKernel(sigma);
  // Stryker disable next-line StringLiteral: equivalent mutant, any axis other than rows blurs along columns.
  return blurAlong(blurAlong(grid, kernel, 'rows'), kernel, 'columns');
}

interface EdgeNode {
  readonly point: GridPoint;
  readonly neighbours: EdgeNode[];
}

type CellEdge = 'top' | 'right' | 'bottom' | 'left';

type CellSegment = readonly [CellEdge, CellEdge];

const SEGMENTS_BY_CORNER_CASE: readonly (readonly CellSegment[])[] = [
  [],
  [['left', 'top']],
  [['top', 'right']],
  [['left', 'right']],
  [['right', 'bottom']],
  [
    ['left', 'top'],
    ['right', 'bottom'],
  ],
  [['top', 'bottom']],
  [['left', 'bottom']],
  [['bottom', 'left']],
  [['bottom', 'top']],
  [
    ['top', 'right'],
    ['bottom', 'left'],
  ],
  [['bottom', 'right']],
  [['right', 'left']],
  [['right', 'top']],
  [['top', 'left']],
  [],
];

interface CellCorners {
  readonly row: number;
  readonly column: number;
  readonly topLeft: number;
  readonly topRight: number;
  readonly bottomRight: number;
  readonly bottomLeft: number;
}

interface EdgeCrossing {
  readonly key: string;
  readonly point: GridPoint;
}

function crossing(from: number, toward: number, level: number): number {
  return (level - from) / (toward - from);
}

const CROSSING_BY_EDGE: Readonly<
  Record<CellEdge, (cell: CellCorners, level: number) => EdgeCrossing>
> = {
  top: ({ row, column, topLeft, topRight }, level) => ({
    key: `h${row}:${column}`,
    point: { column: column + crossing(topLeft, topRight, level), row },
  }),
  right: ({ row, column, topRight, bottomRight }, level) => ({
    key: `v${row}:${column + 1}`,
    point: { column: column + 1, row: row + crossing(topRight, bottomRight, level) },
  }),
  bottom: ({ row, column, bottomLeft, bottomRight }, level) => ({
    key: `h${row + 1}:${column}`,
    point: { column: column + crossing(bottomLeft, bottomRight, level), row: row + 1 },
  }),
  left: ({ row, column, topLeft, bottomLeft }, level) => ({
    key: `v${row}:${column}`,
    point: { column, row: row + crossing(topLeft, bottomLeft, level) },
  }),
};

function segmentsOf(cell: CellCorners, level: number): readonly CellSegment[] {
  const corners = [cell.topLeft, cell.topRight, cell.bottomRight, cell.bottomLeft];
  const cornerCase = corners.reduce(
    (code, value, index) => code + (value >= level ? CORNER_BIT_BASE ** index : 0),
    0,
  );
  return SEGMENTS_BY_CORNER_CASE.filter((_, index) => index === cornerCase).flat();
}

function linkEdges(grid: ElevationGrid, level: number): Map<string, EdgeNode> {
  const nodes = new Map<string, EdgeNode>();
  const nodeFor = ({ key, point }: EdgeCrossing): EdgeNode => {
    const existing = nodes.get(key);
    if (existing !== undefined) return existing;
    const created: EdgeNode = { point, neighbours: [] };
    nodes.set(key, created);
    return created;
  };
  for (let row = 0; row + 1 < grid.height; row++) {
    for (let column = 0; column + 1 < grid.width; column++) {
      const cell: CellCorners = {
        row,
        column,
        topLeft: readElevation(grid, row, column),
        topRight: readElevation(grid, row, column + 1),
        bottomRight: readElevation(grid, row + 1, column + 1),
        bottomLeft: readElevation(grid, row + 1, column),
      };
      for (const [firstEdge, secondEdge] of segmentsOf(cell, level)) {
        const firstNode = nodeFor(CROSSING_BY_EDGE[firstEdge](cell, level));
        const secondNode = nodeFor(CROSSING_BY_EDGE[secondEdge](cell, level));
        firstNode.neighbours.push(secondNode);
        secondNode.neighbours.push(firstNode);
      }
    }
  }
  return nodes;
}

function walkFrom(start: EdgeNode, visited: Set<EdgeNode>): Isoline {
  const chain: EdgeNode[] = [start];
  visited.add(start);
  let current = start;
  for (
    let next = current.neighbours.find((neighbour) => !visited.has(neighbour));
    next !== undefined;
    next = current.neighbours.find((neighbour) => !visited.has(neighbour))
  ) {
    visited.add(next);
    chain.push(next);
    current = next;
  }
  const isClosed = chain.length >= SMALLEST_RING_CROSSINGS && current.neighbours.includes(start);
  return { points: chain.map((node) => node.point), isClosed };
}

export function traceIsolines(grid: ElevationGrid, level: number): readonly Isoline[] {
  const nodes = [...linkEdges(grid, level).values()];
  const openEnds = nodes.filter((node) => node.neighbours.length === 1);
  const visited = new Set<EdgeNode>();
  const isolines: Isoline[] = [];
  for (const start of [...openEnds, ...nodes]) {
    if (visited.has(start)) continue;
    isolines.push(walkFrom(start, visited));
  }
  return isolines;
}

function distanceToSegment(point: GridPoint, start: GridPoint, end: GridPoint): number {
  const deltaColumn = end.column - start.column;
  const deltaRow = end.row - start.row;
  const length = Math.hypot(deltaColumn, deltaRow);
  if (length === 0) return Math.hypot(point.column - start.column, point.row - start.row);
  return (
    Math.abs(deltaColumn * (point.row - start.row) - deltaRow * (point.column - start.column)) /
    length
  );
}

function farthestFromChord(
  points: readonly GridPoint[],
  first: number,
  last: number,
): { readonly index: number; readonly distance: number } {
  const chord = points.slice(first, last + 1);
  const start = chord.reduce((kept) => kept);
  const end = chord.reduce((_, point) => point);
  let index = first;
  let distance = 0;
  for (const [offset, point] of chord.slice(1, -1).entries()) {
    const candidate = distanceToSegment(point, start, end);
    if (candidate > distance) {
      distance = candidate;
      index = first + 1 + offset;
    }
  }
  return { index, distance };
}

export function simplifyPolyline(
  points: readonly GridPoint[],
  tolerance: number,
): readonly GridPoint[] {
  if (points.length < MINIMUM_SIMPLIFIABLE_POINTS) return points;
  const lastIndex = points.length - 1;
  const kept = new Set<number>([0, lastIndex]);
  const pending: (readonly [number, number])[] = [[0, lastIndex]];
  for (let span = pending.pop(); span !== undefined; span = pending.pop()) {
    const [first, last] = span;
    const farthest = farthestFromChord(points, first, last);
    if (farthest.distance > tolerance) {
      kept.add(farthest.index);
      pending.push([first, farthest.index], [farthest.index, last]);
    }
  }
  return points.filter((_, index) => kept.has(index));
}

function roundCoordinate(value: number): number {
  const scale = DECIMAL_BASE ** COORDINATE_DECIMALS;
  return Math.round(value * scale) / scale;
}

export function gridPointToLatLng(point: GridPoint, frame: TileFrame): LatLngPair {
  const worldPixels = CORNER_BIT_BASE ** frame.zoom * frame.tileSizePixels;
  const pixelColumn =
    frame.firstTileColumn * frame.tileSizePixels + (point.column + HALF) * frame.pixelsPerCell;
  const pixelRow =
    frame.firstTileRow * frame.tileSizePixels + (point.row + HALF) * frame.pixelsPerCell;
  const longitude = (pixelColumn / worldPixels) * DEGREES_PER_TURN - DEGREES_PER_HALF_TURN;
  const mercatorRow = 1 - (pixelRow / worldPixels) * CORNER_BIT_BASE;
  const latitudeRadians = Math.atan(Math.sinh(Math.PI * mercatorRow));
  return [
    roundCoordinate((latitudeRadians * DEGREES_PER_HALF_TURN) / Math.PI),
    roundCoordinate(longitude),
  ];
}

function gridExtremes(grid: ElevationGrid): { readonly lowest: number; readonly highest: number } {
  let lowest = Number.POSITIVE_INFINITY;
  let highest = Number.NEGATIVE_INFINITY;
  for (const value of grid.values) {
    lowest = Math.min(lowest, value);
    highest = Math.max(highest, value);
  }
  return { lowest, highest };
}

function closeLoop(isoline: Isoline): readonly GridPoint[] {
  return isoline.isClosed ? [...isoline.points, ...isoline.points.slice(0, 1)] : isoline.points;
}

function toLatLngLines(
  isolines: readonly Isoline[],
  options: ContourOptions,
  shift: number,
): FlatLine[] {
  return isolines
    .filter((isoline) => isoline.points.length >= options.minimumPoints)
    .map((isoline) =>
      simplifyPolyline(closeLoop(isoline), options.toleranceCells).flatMap((point) =>
        gridPointToLatLng({ column: point.column - shift, row: point.row - shift }, options.frame),
      ),
    );
}

function isInsidePadding(grid: ElevationGrid, row: number, column: number): boolean {
  return (
    row >= PAD_CELLS &&
    row < grid.height + PAD_CELLS &&
    column >= PAD_CELLS &&
    column < grid.width + PAD_CELLS
  );
}

export function padGrid(grid: ElevationGrid, borderValue: number): ElevationGrid {
  return buildGrid(
    grid.width + PAD_CELLS + PAD_CELLS,
    grid.height + PAD_CELLS + PAD_CELLS,
    (row, column) =>
      isInsidePadding(grid, row, column)
        ? readElevation(grid, row - PAD_CELLS, column - PAD_CELLS)
        : borderValue,
  );
}

function negateGrid(grid: ElevationGrid): ElevationGrid {
  return { width: grid.width, height: grid.height, values: grid.values.map((value) => -value) };
}

export function buildContourSet(grid: ElevationGrid, options: ContourOptions): ContourSet {
  const { lowest, highest } = gridExtremes(grid);
  const minor: FlatLine[] = [];
  const major: FlatLine[] = [];
  const firstLevel = Math.ceil(lowest / options.minorStepMeters) * options.minorStepMeters;
  // Stryker disable next-line EqualityOperator: equivalent mutant, a level equal to the highest cell is traced at the level plus the nudge, above every cell, so it draws nothing either way.
  for (let level = firstLevel; level <= highest; level += options.minorStepMeters) {
    const lines = toLatLngLines(traceIsolines(grid, level + LEVEL_NUDGE_METERS), options, 0);
    const target = level % options.majorEveryMeters === 0 ? major : minor;
    target.push(...lines);
  }
  const lakeGrid = negateGrid(padGrid(grid, options.lakeSurfaceMeters + 1));
  const lake = toLatLngLines(
    traceIsolines(lakeGrid, -options.lakeSurfaceMeters),
    options,
    PAD_CELLS,
  );
  return { minor, major, lake };
}
