import { deflateSync, inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  blurAlong,
  blurGrid,
  buildContourSet,
  type ContourOptions,
  type DecodedImage,
  decodePng,
  downsampleGrid,
  type ElevationGrid,
  gaussianKernel,
  gridPointToLatLng,
  mosaicElevation,
  padGrid,
  PngDecodeError,
  readElevation,
  simplifyPolyline,
  terrariumElevationMeters,
  type TileFrame,
  traceIsolines,
} from './contours.utils';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const COLOUR_TYPE_RGB = 2;
const COLOUR_TYPE_RGBA = 6;

interface PngShape {
  readonly width: number;
  readonly height: number;
  readonly colourType?: number;
  readonly bitDepth?: number;
  readonly interlace?: number;
}

function uint32(value: number): number[] {
  return [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
}

function chunk(type: string, data: readonly number[]): number[] {
  return [
    ...uint32(data.length),
    ...Array.from(type, (character) => character.charCodeAt(0)),
    ...data,
    0,
    0,
    0,
    0,
  ];
}

function header(shape: PngShape): number[] {
  return chunk('IHDR', [
    ...uint32(shape.width),
    ...uint32(shape.height),
    shape.bitDepth ?? 8,
    shape.colourType ?? COLOUR_TYPE_RGB,
    0,
    0,
    shape.interlace ?? 0,
  ]);
}

function paeth(left: number, above: number, aboveLeft: number): number {
  const estimate = left + above - aboveLeft;
  const toLeft = Math.abs(estimate - left);
  const toAbove = Math.abs(estimate - above);
  const toAboveLeft = Math.abs(estimate - aboveLeft);
  if (toLeft <= toAbove && toLeft <= toAboveLeft) return left;
  if (toAbove <= toAboveLeft) return above;
  return aboveLeft;
}

function filterRow(
  filter: number,
  row: readonly number[],
  previous: readonly number[],
  channels: number,
): number[] {
  return row.map((raw, index) => {
    const left = index >= channels ? (row[index - channels] ?? 0) : 0;
    const above = previous[index] ?? 0;
    const aboveLeft = index >= channels ? (previous[index - channels] ?? 0) : 0;
    const predictions = [
      0,
      left,
      above,
      Math.floor((left + above) / 2),
      paeth(left, above, aboveLeft),
    ];
    return (raw - (predictions[filter] ?? 0) + 256) % 256;
  });
}

function encodePng(
  rows: readonly (readonly number[])[],
  filters: readonly number[],
  shape: PngShape,
): Uint8Array {
  const channels = shape.colourType === COLOUR_TYPE_RGBA ? 4 : 3;
  const filtered = rows.flatMap((row, index) => [
    filters[index] ?? 0,
    ...filterRow(filters[index] ?? 0, row, rows[index - 1] ?? [], channels),
  ]);
  const compressed = [...deflateSync(Uint8Array.from(filtered))];
  const half = Math.floor(compressed.length / 2);
  return Uint8Array.from([
    ...SIGNATURE,
    ...header(shape),
    ...chunk('tEXt', [65]),
    ...chunk('IDAT', compressed.slice(0, half)),
    ...chunk('IDAT', compressed.slice(half)),
    ...chunk('IEND', []),
  ]);
}

const inflate = (compressed: Uint8Array) => inflateSync(compressed);

function tileImage(elevations: readonly number[]): DecodedImage {
  return {
    width: 1,
    height: 1,
    channels: 3,
    pixels: Uint8Array.from(elevations.flatMap(terrariumPixel)),
  };
}

function terrariumPixel(elevation: number): number[] {
  return [128 + Math.floor(elevation / 256), elevation % 256, 0];
}

function gridOf(rows: readonly (readonly number[])[]): ElevationGrid {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    values: Float64Array.from(rows.flat()),
  };
}

function valuesOf(grid: ElevationGrid): number[][] {
  return Array.from({ length: grid.height }, (_, row) =>
    Array.from({ length: grid.width }, (_, column) => readElevation(grid, row, column)),
  );
}

const GRADIENT_ROWS = [
  [10, 200, 30, 40, 250, 60],
  [70, 5, 90, 100, 1, 120],
  [130, 140, 255, 0, 170, 180],
  [190, 3, 210, 220, 7, 240],
  [17, 99, 33, 44, 66, 88],
];

// @FollowsBlueprint test-pure-unit
describe('decodePng', () => {
  it('undoes each of the five scanline filters on an RGB image split over two data chunks', () => {
    const image = decodePng(
      encodePng(GRADIENT_ROWS, [0, 1, 2, 3, 4], { width: 2, height: 5 }),
      inflate,
    );
    expect(image.width).toBe(2);
    expect(image.height).toBe(5);
    expect(image.channels).toBe(3);
    expect([...image.pixels]).toEqual(GRADIENT_ROWS.flat());
  });

  it('predicts a Paeth byte from the pixel above and to the left when it is the closest', () => {
    const rows = [
      [50, 50, 50, 0, 0, 0],
      [100, 100, 100, 7, 8, 9],
    ];
    const image = decodePng(encodePng(rows, [0, 4], { width: 2, height: 2 }), inflate);
    expect([...image.pixels]).toEqual(rows.flat());
  });

  it.each([
    [
      'the left byte when it ties with the above-left byte',
      [
        [50, 50, 50, 60, 60, 60],
        [30, 30, 30, 7, 8, 9],
      ],
    ],
    [
      'the above byte when it ties with the above-left byte',
      [
        [50, 50, 50, 30, 30, 30],
        [60, 60, 60, 7, 8, 9],
      ],
    ],
  ])('predicts a Paeth byte from %s', (_, rows) => {
    const image = decodePng(encodePng(rows, [0, 4], { width: 2, height: 2 }), inflate);
    expect([...image.pixels]).toEqual(rows.flat());
  });

  it('decodes four channels for an RGBA image', () => {
    const rows = [
      [1, 2, 3, 4, 250, 251, 252, 253],
      [9, 8, 7, 6, 5, 4, 3, 2],
    ];
    const image = decodePng(
      encodePng(rows, [4, 4], { width: 2, height: 2, colourType: COLOUR_TYPE_RGBA }),
      inflate,
    );
    expect(image.channels).toBe(4);
    expect([...image.pixels]).toEqual(rows.flat());
  });

  it('refuses bytes that are not a PNG', () => {
    expect(() => decodePng(Uint8Array.from([1, 2, 3]), inflate)).toThrow(
      new PngDecodeError('not-a-png'),
    );
  });

  it('refuses bytes that share only the first half of the PNG signature', () => {
    const bytes = Uint8Array.from([137, 80, 78, 71, 0, 0, 0, 0, ...chunk('IEND', [])]);
    expect(() => decodePng(bytes, inflate)).toThrow(new PngDecodeError('not-a-png'));
  });

  it('refuses a PNG with no header chunk', () => {
    const bytes = Uint8Array.from([...SIGNATURE, ...chunk('IEND', [])]);
    expect(() => decodePng(bytes, inflate)).toThrow(new PngDecodeError('missing-header'));
  });

  it.each([
    ['a greyscale image', { width: 1, height: 1, colourType: 0 }],
    ['a 16-bit image', { width: 1, height: 1, bitDepth: 16 }],
    ['an interlaced image', { width: 1, height: 1, interlace: 1 }],
  ])('refuses %s', (_, shape) => {
    const bytes = Uint8Array.from([...SIGNATURE, ...header(shape), ...chunk('IEND', [])]);
    expect(() => decodePng(bytes, inflate)).toThrow(new PngDecodeError('unsupported-format'));
  });

  it('refuses a scanline filter past Paeth', () => {
    const compressed = [...deflateSync(Uint8Array.from([5, 1, 2, 3]))];
    const bytes = Uint8Array.from([
      ...SIGNATURE,
      ...header({ width: 1, height: 1 }),
      ...chunk('IDAT', compressed),
      ...chunk('IEND', []),
    ]);
    expect(() => decodePng(bytes, inflate)).toThrow(new PngDecodeError('unsupported-filter'));
  });

  it('names the failure on the error', () => {
    const error = new PngDecodeError('missing-header');
    expect(error.name).toBe('PngDecodeError');
    expect(error.reason).toBe('missing-header');
    expect(error.message).toBe('PNG cannot be decoded: missing-header');
  });
});

describe('terrariumElevationMeters', () => {
  it('reads red times 256 plus green plus blue over 256, minus 32768', () => {
    expect(terrariumElevationMeters(129, 118, 128)).toBe(374.5);
  });

  it('reads sea level at red 128 with no green or blue', () => {
    expect(terrariumElevationMeters(128, 0, 0)).toBe(0);
  });
});

describe('readElevation', () => {
  const grid = gridOf([
    [1, 2],
    [3, 4],
  ]);

  it('reads the value at a row and a column', () => {
    expect(readElevation(grid, 1, 0)).toBe(3);
  });

  it('answers no elevation past the end of the grid', () => {
    expect(readElevation(grid, 2, 0)).toBeNaN();
  });
});

describe('mosaicElevation', () => {
  it('lays tiles out by their column and row, whatever order they arrive in', () => {
    const grid = mosaicElevation(
      [
        { tileColumn: 11, tileRow: 7, image: tileImage([40]) },
        { tileColumn: 10, tileRow: 7, image: tileImage([30]) },
        { tileColumn: 10, tileRow: 6, image: tileImage([10]) },
        { tileColumn: 11, tileRow: 6, image: tileImage([300]) },
      ],
      1,
    );
    expect(valuesOf(grid)).toEqual([
      [10, 300],
      [30, 40],
    ]);
  });

  it('offsets each tile by its size in pixels', () => {
    const grid = mosaicElevation(
      [
        { tileColumn: 3, tileRow: 5, image: tileImage([1, 2, 3, 4]) },
        { tileColumn: 4, tileRow: 5, image: tileImage([5, 6, 7, 8]) },
        { tileColumn: 3, tileRow: 6, image: tileImage([9, 10, 11, 12]) },
        { tileColumn: 4, tileRow: 6, image: tileImage([13, 14, 15, 16]) },
      ],
      2,
    );
    expect(valuesOf(grid)).toEqual([
      [1, 2, 5, 6],
      [3, 4, 7, 8],
      [9, 10, 13, 14],
      [11, 12, 15, 16],
    ]);
  });

  it('reads RGBA pixels by skipping the alpha channel', () => {
    const grid = mosaicElevation(
      [
        {
          tileColumn: 0,
          tileRow: 0,
          image: {
            width: 2,
            height: 2,
            channels: 4,
            pixels: Uint8Array.from([128, 1, 0, 9, 128, 2, 0, 9, 128, 3, 0, 9, 128, 4, 0, 9]),
          },
        },
      ],
      2,
    );
    expect(valuesOf(grid)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});

describe('downsampleGrid', () => {
  it('averages each block and drops the incomplete edge', () => {
    const grid = gridOf([
      [1, 3, 10, 30, 99],
      [5, 7, 50, 70, 99],
      [99, 99, 99, 99, 99],
    ]);
    expect(valuesOf(downsampleGrid(grid, 2))).toEqual([[4, 40]]);
  });

  it('reads each output row from its own block of rows', () => {
    const grid = gridOf([
      [1, 1, 2, 2],
      [1, 1, 2, 2],
      [3, 3, 4, 4],
      [3, 3, 4, 4],
    ]);
    expect(valuesOf(downsampleGrid(grid, 2))).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });
});

describe('gaussianKernel', () => {
  it('reaches three sigmas on each side and sums to one', () => {
    const kernel = gaussianKernel(1);
    expect(kernel).toHaveLength(7);
    expect(kernel.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 12);
  });

  it('is symmetric and heaviest at the centre', () => {
    const kernel = gaussianKernel(1);
    expect(kernel[0]).toBeCloseTo(kernel[6] ?? 0, 12);
    expect(kernel[3]).toBeCloseTo(0.39905, 5);
    expect(kernel[2]).toBeCloseTo(0.24204, 5);
  });

  it('spreads wider with a wider sigma', () => {
    const kernel = gaussianKernel(2);
    expect(kernel).toHaveLength(13);
    expect(kernel[6]).toBeCloseTo(0.19968, 5);
    expect(kernel[5]).toBeCloseTo(0.17621, 5);
  });

  it('rounds a fractional reach up', () => {
    expect(gaussianKernel(0.5)).toHaveLength(5);
  });
});

describe('blurAlong', () => {
  const kernel = [0.25, 0.5, 0.25];

  it('weighs neighbours along a row only', () => {
    expect(valuesOf(blurAlong(gridOf([[0, 9, 0]]), kernel, 'rows'))).toEqual([[2.25, 4.5, 2.25]]);
  });

  it('weighs neighbours along a column only', () => {
    expect(valuesOf(blurAlong(gridOf([[0], [9], [0]]), kernel, 'columns'))).toEqual([
      [2.25],
      [4.5],
      [2.25],
    ]);
  });
});

describe('blurGrid', () => {
  it('leaves a flat grid flat, edges included', () => {
    const grid = gridOf([
      [5, 5, 5],
      [5, 5, 5],
    ]);
    for (const row of valuesOf(blurGrid(grid, 1))) {
      for (const value of row) expect(value).toBeCloseTo(5, 12);
    }
  });

  it('spreads a single bump to its neighbours along both axes', () => {
    const grid = gridOf([
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 9, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
    ]);
    const blurred = valuesOf(blurGrid(grid, 0.5));
    const kernel = gaussianKernel(0.5);
    const centreWeight = kernel[2] ?? 0;
    const nextWeight = kernel[1] ?? 0;
    expect(blurred[2]?.[2]).toBeCloseTo(9 * centreWeight * centreWeight, 12);
    expect(blurred[2]?.[3]).toBeCloseTo(9 * centreWeight * nextWeight, 12);
    expect(blurred[1]?.[2]).toBeCloseTo(9 * centreWeight * nextWeight, 12);
    expect(blurred[1]?.[1]).toBeCloseTo(9 * nextWeight * nextWeight, 12);
  });

  it('clamps at the edge instead of reading past it', () => {
    const blurred = valuesOf(blurGrid(gridOf([[0, 10]]), 0.5));
    const kernel = gaussianKernel(0.5);
    expect(blurred[0]?.[0]).toBeCloseTo(10 * ((kernel[3] ?? 0) + (kernel[4] ?? 0)), 12);
  });
});

describe('traceIsolines', () => {
  it('rings a single summit with one closed line through the four mid-edges', () => {
    const grid = gridOf([
      [0, 0, 0],
      [0, 10, 0],
      [0, 0, 0],
    ]);
    const [ring, ...others] = traceIsolines(grid, 5);
    expect(others).toEqual([]);
    expect(ring?.isClosed).toBe(true);
    expect(ring?.points).toHaveLength(4);
    expect(ring?.points).toEqual(
      expect.arrayContaining([
        { column: 1, row: 0.5 },
        { column: 1.5, row: 1 },
        { column: 1, row: 1.5 },
        { column: 0.5, row: 1 },
      ]),
    );
  });

  it('crosses a slope with one open line, walked from an end', () => {
    const grid = gridOf([
      [0, 4, 8],
      [0, 4, 8],
      [0, 4, 8],
    ]);
    const isolines = traceIsolines(grid, 6);
    expect(isolines).toEqual([
      {
        isClosed: false,
        points: [
          { column: 1.5, row: 0 },
          { column: 1.5, row: 1 },
          { column: 1.5, row: 2 },
        ],
      },
    ]);
  });

  it('walks a bending open line from an end, even when its first crossing found is in the middle', () => {
    const isolines = traceIsolines(
      gridOf([
        [0, 0, 0],
        [0, 9, 9],
        [0, 9, 9],
      ]),
      4.5,
    );
    expect(isolines).toHaveLength(1);
    expect(isolines[0]?.isClosed).toBe(false);
    expect(isolines[0]?.points).toHaveLength(4);
  });

  it('places the crossing by linear interpolation', () => {
    const [line] = traceIsolines(
      gridOf([
        [0, 10],
        [0, 10],
      ]),
      2.5,
    );
    expect(line?.points).toEqual([
      { column: 0.25, row: 0 },
      { column: 0.25, row: 1 },
    ]);
  });

  it.each([
    [
      'top-left and bottom-right high',
      [
        [9, 0],
        [0, 9],
      ],
      [
        [
          { column: 0, row: 0.5 },
          { column: 0.5, row: 0 },
        ],
        [
          { column: 1, row: 0.5 },
          { column: 0.5, row: 1 },
        ],
      ],
    ],
    [
      'top-right and bottom-left high',
      [
        [0, 9],
        [9, 0],
      ],
      [
        [
          { column: 0.5, row: 0 },
          { column: 1, row: 0.5 },
        ],
        [
          { column: 0.5, row: 1 },
          { column: 0, row: 0.5 },
        ],
      ],
    ],
  ])('splits a saddle with %s into two lines', (_, rows, expected) => {
    const lines = traceIsolines(gridOf(rows), 4.5).map((line) => line.points);
    expect(lines).toHaveLength(2);
    for (const points of expected) {
      expect(lines).toContainEqual(expect.arrayContaining(points));
    }
  });

  it.each([
    [
      'only the top-left corner',
      [
        [9, 0],
        [0, 0],
      ],
      [
        { column: 0, row: 0.5 },
        { column: 0.5, row: 0 },
      ],
    ],
    [
      'only the top-right corner',
      [
        [0, 9],
        [0, 0],
      ],
      [
        { column: 0.5, row: 0 },
        { column: 1, row: 0.5 },
      ],
    ],
    [
      'only the bottom-right corner',
      [
        [0, 0],
        [0, 9],
      ],
      [
        { column: 1, row: 0.5 },
        { column: 0.5, row: 1 },
      ],
    ],
    [
      'only the bottom-left corner',
      [
        [0, 0],
        [9, 0],
      ],
      [
        { column: 0.5, row: 1 },
        { column: 0, row: 0.5 },
      ],
    ],
    [
      'the top edge',
      [
        [9, 9],
        [0, 0],
      ],
      [
        { column: 0, row: 0.5 },
        { column: 1, row: 0.5 },
      ],
    ],
    [
      'the left edge',
      [
        [9, 0],
        [9, 0],
      ],
      [
        { column: 0.5, row: 0 },
        { column: 0.5, row: 1 },
      ],
    ],
    [
      'all but the bottom-left corner',
      [
        [9, 9],
        [0, 9],
      ],
      [
        { column: 0, row: 0.5 },
        { column: 0.5, row: 1 },
      ],
    ],
    [
      'all but the bottom-right corner',
      [
        [9, 9],
        [9, 0],
      ],
      [
        { column: 1, row: 0.5 },
        { column: 0.5, row: 1 },
      ],
    ],
    [
      'all but the top-right corner',
      [
        [9, 0],
        [9, 9],
      ],
      [
        { column: 0.5, row: 0 },
        { column: 1, row: 0.5 },
      ],
    ],
    [
      'all but the top-left corner',
      [
        [0, 9],
        [9, 9],
      ],
      [
        { column: 0, row: 0.5 },
        { column: 0.5, row: 0 },
      ],
    ],
  ])('cuts a cell where %s is high', (_, rows, expected) => {
    const lines = traceIsolines(gridOf(rows), 4.5);
    expect(lines).toHaveLength(1);
    expect(lines[0]?.isClosed).toBe(false);
    expect(lines[0]?.points).toEqual(expect.arrayContaining(expected));
    expect(lines[0]?.points).toHaveLength(2);
  });

  it('draws nothing on a cell entirely above or entirely below', () => {
    expect(
      traceIsolines(
        gridOf([
          [9, 9],
          [9, 9],
        ]),
        4.5,
      ),
    ).toEqual([]);
    expect(
      traceIsolines(
        gridOf([
          [0, 0],
          [0, 0],
        ]),
        4.5,
      ),
    ).toEqual([]);
  });

  it('counts a corner exactly at the level as high', () => {
    expect(
      traceIsolines(
        gridOf([
          [5, 0],
          [0, 0],
        ]),
        5,
      ),
    ).toHaveLength(1);
  });
});

describe('simplifyPolyline', () => {
  it('keeps a line of two points as it is', () => {
    const line = [
      { column: 0, row: 0 },
      { column: 1, row: 1 },
    ];
    expect(simplifyPolyline(line, 1)).toBe(line);
  });

  it('drops points that sit within the tolerance of the chord', () => {
    const line = [
      { column: 0, row: 0 },
      { column: 1, row: 0.2 },
      { column: 2, row: -0.2 },
      { column: 3, row: 0 },
    ];
    expect(simplifyPolyline(line, 0.5)).toEqual([
      { column: 0, row: 0 },
      { column: 3, row: 0 },
    ]);
  });

  it('keeps the farthest point beyond the tolerance, then recurses on both halves', () => {
    const line = [
      { column: 0, row: 0 },
      { column: 1, row: 1.6 },
      { column: 2, row: 3 },
      { column: 3, row: 2.5 },
      { column: 4, row: 0 },
    ];
    expect(simplifyPolyline(line, 0.5)).toEqual([
      { column: 0, row: 0 },
      { column: 2, row: 3 },
      { column: 3, row: 2.5 },
      { column: 4, row: 0 },
    ]);
  });

  it('keeps a point exactly at the tolerance out', () => {
    const line = [
      { column: 0, row: 0 },
      { column: 1, row: 0.5 },
      { column: 2, row: 0 },
    ];
    expect(simplifyPolyline(line, 0.5)).toEqual([
      { column: 0, row: 0 },
      { column: 2, row: 0 },
    ]);
  });

  it('keeps the first of two points equally far from the chord', () => {
    const line = [
      { column: 0, row: 0 },
      { column: 1, row: 2 },
      { column: 2, row: 1 },
      { column: 3, row: -3 },
    ];
    expect(simplifyPolyline(line, 1)).toEqual([
      { column: 0, row: 0 },
      { column: 1, row: 2 },
      { column: 3, row: -3 },
    ]);
  });

  it.each([
    [
      'a horizontal chord away from the origin',
      [
        { column: 0, row: 1 },
        { column: 1, row: 1.1 },
        { column: 2, row: 1 },
      ],
    ],
    [
      'a vertical chord away from the origin',
      [
        { column: 1, row: 0 },
        { column: 1.1, row: 1 },
        { column: 1, row: 2 },
      ],
    ],
  ])('measures the distance to %s', (_, line) => {
    expect(simplifyPolyline(line, 0.4)).toEqual([line[0], line[2]]);
  });

  it('measures a closed loop away from the origin from its start point', () => {
    const loop = [
      { column: 4, row: 4 },
      { column: 4.2, row: 4.2 },
      { column: 4, row: 4 },
    ];
    expect(simplifyPolyline(loop, 1)).toEqual([
      { column: 4, row: 4 },
      { column: 4, row: 4 },
    ]);
  });

  it('measures from the start point when a closed loop makes the chord a point', () => {
    const loop = [
      { column: 0, row: 0 },
      { column: 3, row: 4 },
      { column: 0, row: 0 },
    ];
    expect(simplifyPolyline(loop, 4.9)).toEqual(loop);
    expect(simplifyPolyline(loop, 5)).toEqual([
      { column: 0, row: 0 },
      { column: 0, row: 0 },
    ]);
  });
});

describe('gridPointToLatLng', () => {
  const frame: TileFrame = {
    zoom: 1,
    firstTileColumn: 1,
    firstTileRow: 1,
    tileSizePixels: 2,
    pixelsPerCell: 1,
  };

  it('puts the centre of the first cell half a pixel into the first tile', () => {
    expect(gridPointToLatLng({ column: -0.5, row: -0.5 }, frame)).toEqual([0, 0]);
  });

  it('projects a cell centre through Web Mercator, rounded to five decimals', () => {
    expect(gridPointToLatLng({ column: 0, row: 0 }, frame)).toEqual([-40.9799, 45]);
  });

  it('scales the cell by the pixels it stands for', () => {
    const coarse = { ...frame, pixelsPerCell: 2 };
    expect(gridPointToLatLng({ column: -0.5, row: -0.5 }, coarse)).toEqual([0, 0]);
    expect(gridPointToLatLng({ column: 0, row: -0.5 }, coarse)).toEqual([0, 90]);
    expect(gridPointToLatLng({ column: -0.5, row: 0 }, coarse)).toEqual([-66.51326, 0]);
  });
});

describe('padGrid', () => {
  it('surrounds the grid with one cell of the border value', () => {
    expect(valuesOf(padGrid(gridOf([[1, 2]]), 7))).toEqual([
      [7, 7, 7, 7],
      [7, 1, 2, 7],
      [7, 7, 7, 7],
    ]);
  });
});

describe('buildContourSet', () => {
  const frame: TileFrame = {
    zoom: 3,
    firstTileColumn: 4,
    firstTileRow: 2,
    tileSizePixels: 256,
    pixelsPerCell: 1,
  };
  const options: ContourOptions = {
    minorStepMeters: 10,
    majorEveryMeters: 50,
    lakeSurfaceMeters: 25,
    toleranceCells: 0.01,
    minimumPoints: 3,
    frame,
  };
  const hill = gridOf([
    [20, 20, 20, 20, 20],
    [20, 30, 30, 30, 20],
    [20, 30, 60, 30, 20],
    [20, 30, 30, 30, 20],
    [20, 20, 20, 20, 20],
  ]);

  it('files the 50 m line as major and the others as minor', () => {
    const contours = buildContourSet(hill, options);
    expect(contours.major).toHaveLength(1);
    expect(contours.minor).toHaveLength(3);
  });

  it('closes each ring by repeating its first point, as flat latitude and longitude pairs', () => {
    const [ring] = buildContourSet(hill, options).major;
    expect(ring?.slice(0, 2)).toEqual(ring?.slice(-2));
    expect((ring?.length ?? 0) % 2).toBe(0);
  });

  it('starts at the first multiple of the step above the lowest point', () => {
    const contours = buildContourSet(
      gridOf([
        [11, 11],
        [29, 29],
      ]),
      {
        ...options,
        minimumPoints: 2,
      },
    );
    expect(contours.minor).toHaveLength(1);
    expect(contours.major).toEqual([]);
  });

  it('traces each level just above it, so a cell exactly at a level counts as below', () => {
    const contours = buildContourSet(
      gridOf([
        [10, 0],
        [0, 0],
      ]),
      { ...options, minimumPoints: 2 },
    );
    expect(contours.major).toHaveLength(1);
    expect(contours.minor).toEqual([]);
  });

  it('rings the whole frame when every cell is below the lake surface', () => {
    const contours = buildContourSet(
      gridOf([
        [0, 0],
        [0, 0],
      ]),
      options,
    );
    expect(contours.lake).toHaveLength(1);
  });

  it('drops lines shorter than the minimum', () => {
    const contours = buildContourSet(
      gridOf([
        [11, 11],
        [29, 29],
      ]),
      options,
    );
    expect(contours.minor).toEqual([]);
  });

  it('outlines the lake below its surface and closes it along the frame edge', () => {
    const contours = buildContourSet(
      gridOf([
        [0, 0, 50],
        [0, 0, 50],
        [50, 50, 50],
      ]),
      { ...options, majorEveryMeters: 1000 },
    );
    const [lake, ...others] = contours.lake;
    expect(others).toEqual([]);
    const [edgeLatitude, edgeLongitude] = gridPointToLatLng({ column: -0.5, row: -0.5 }, frame);
    const corners: (readonly [number, number])[] = [];
    for (let index = 0; index + 1 < (lake?.length ?? 0); index += 2) {
      corners.push([lake?.[index] ?? 0, lake?.[index + 1] ?? 0]);
    }
    expect(corners[0]).toEqual(corners.at(-1));
    expect(corners.some(([latitude]) => latitude > edgeLatitude)).toBe(true);
    expect(corners.some(([, longitude]) => longitude < edgeLongitude)).toBe(true);
  });
});
