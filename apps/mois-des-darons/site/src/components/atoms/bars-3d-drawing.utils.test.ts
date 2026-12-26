import { describe, expect, it } from 'vitest';
import { layoutBars3d, wrapAngle } from './bars-3d-drawing.utils';
import {
  buildCrossingPlot,
  CHART_SIZES,
  DAYS,
  describeTexts,
  expectReadableTexts,
  LOW_SIZES,
  MEMBERS,
  TASKS,
  WEEKDAYS,
} from './chart-drawing.test-utils';
import { selectLabelSize } from './chart-labels.utils';

const MEMBER_AXIS = { categories: MEMBERS, isOrdered: false };
const TASK_AXIS = { categories: TASKS, isOrdered: false };
const DAY_AXIS = { categories: DAYS, isOrdered: true };
const PAIRS = [
  { columns: { categories: WEEKDAYS, isOrdered: true }, rows: MEMBER_AXIS },
  { columns: MEMBER_AXIS, rows: TASK_AXIS },
  { columns: DAY_AXIS, rows: MEMBER_AXIS },
];
const ANGLES = [0, 35, 90, 130, 180, 230, 270, 320];
const SMALL = {
  size: { width: 200, height: 120 },
  columns: { categories: WEEKDAYS.slice(0, 2), isOrdered: true },
};

function readSpots(path: string) {
  return path
    .slice(1)
    .split('L')
    .map((spot) => spot.split(' ').map(Number));
}

// @FollowsBlueprint test-pure-unit
describe('wrapAngle', () => {
  it('stays within one turn, either way', () => {
    expect([-10, 0, 359, 360, 730].map(wrapAngle)).toEqual([350, 0, 359, 0, 10]);
  });
});

describe('layoutBars3d', () => {
  it.each([...CHART_SIZES, ...LOW_SIZES.slice(0, 2)])(
    'keeps every label readable at any angle in $width x $height',
    (size) => {
      const labelSize = selectLabelSize(size);
      for (const axes of PAIRS) {
        for (const angle of ANGLES) {
          const plot = buildCrossingPlot({ size, labelSize, ...axes });
          const { texts, heatKey, bars, floor } = layoutBars3d({ ...plot, angle });
          expectReadableTexts([...texts, ...(heatKey?.texts ?? [])], size, labelSize);
          const paths = [
            floor,
            ...bars.flatMap(({ top, columnFace, rowFace }) => [top, columnFace, rowFace]),
          ];
          for (const [x = -1, y = -1] of paths.flatMap(readSpots)) {
            expect(x).toBeGreaterThanOrEqual(0);
            expect(x).toBeLessThanOrEqual(size.width);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y).toBeLessThanOrEqual(size.height);
          }
        }
      }
    },
  );

  it('draws a bar over each value above 0, back to front', () => {
    const plot = buildCrossingPlot({
      ...SMALL,
      values: [
        [4, 0],
        [2, 1],
      ],
      top: 4,
    });
    expect(layoutBars3d({ ...plot, angle: 35 })).toMatchInlineSnapshot(`
      {
        "bars": [
          {
            "columnFace": "M109.9 77.7L99.1 85.4L99.1 44.5L109.9 36.7",
            "heatStep": "darkest",
            "key": "0 0",
            "rowFace": "M83.6 80.0L99.1 85.4L99.1 44.5L83.6 39.1",
            "top": "M94.5 31.3L109.9 36.7L99.1 44.5L83.6 39.1",
          },
          {
            "columnFace": "M94.9 88.4L84.0 96.1L84.0 75.7L94.9 68.0",
            "heatStep": "medium",
            "key": "1 0",
            "rowFace": "M68.6 90.7L84.0 96.1L84.0 75.7L68.6 70.3",
            "top": "M79.4 62.5L94.9 68.0L84.0 75.7L68.6 70.3",
          },
          {
            "columnFace": "M116.4 95.9L105.5 103.7L105.5 93.4L116.4 85.7",
            "heatStep": "light",
            "key": "1 1",
            "rowFace": "M90.1 98.3L105.5 103.7L105.5 93.4L90.1 88.0",
            "top": "M100.9 80.3L116.4 85.7L105.5 93.4L90.1 88.0",
          },
        ],
        "floor": "M93.6 69.7L136.6 84.7L106.4 106.2L63.4 91.2",
        "grid": [
          "M93.6 69.7L63.4 91.2",
          "M115.1 77.2L84.9 98.7",
          "M136.6 84.7L106.4 106.2",
          "M93.6 69.7L136.6 84.7",
          "M78.5 80.4L121.5 95.5",
          "M63.4 91.2L106.4 106.2",
        ],
        "heatKey": {
          "swatches": [
            {
              "heatStep": "none",
              "height": 9,
              "width": 9,
              "x": 10.959999999999999,
              "y": 3,
            },
            {
              "heatStep": "faint",
              "height": 9,
              "width": 9,
              "x": 20.96,
              "y": 3,
            },
            {
              "heatStep": "light",
              "height": 9,
              "width": 9,
              "x": 30.96,
              "y": 3,
            },
            {
              "heatStep": "medium",
              "height": 9,
              "width": 9,
              "x": 40.96,
              "y": 3,
            },
            {
              "heatStep": "strong",
              "height": 9,
              "width": 9,
              "x": 50.96,
              "y": 3,
            },
            {
              "heatStep": "darkest",
              "height": 9,
              "width": 9,
              "x": 60.96,
              "y": 3,
            },
          ],
          "texts": [
            {
              "anchor": "start",
              "key": "key lowest",
              "text": "0",
              "tone": "name",
              "x": 0,
              "y": 12,
            },
            {
              "anchor": "start",
              "key": "key highest",
              "text": "4",
              "tone": "name",
              "x": 74.96,
              "y": 12,
            },
          ],
          "width": 81.91999999999999,
        },
        "leaders": [
          {
            "key": "column Lundi",
            "path": "M52.9 87.5L74.2 94.9",
          },
          {
            "key": "column Mardi",
            "path": "M52.9 102.5L95.7 102.5",
          },
          {
            "key": "row Moustache",
            "path": "M147.1 85.9L129.0 90.1",
          },
          {
            "key": "row Grand Daron",
            "path": "M147.1 100.9L114.0 100.9",
          },
        ],
        "texts": [
          {
            "anchor": "end",
            "key": "column Lundi",
            "text": "Lundi",
            "tone": "name",
            "x": 47.88,
            "y": 91.7923897980296,
          },
          {
            "anchor": "end",
            "key": "column Mardi",
            "text": "Mardi",
            "tone": "name",
            "x": 47.88,
            "y": 106.7923897980296,
          },
          {
            "anchor": "start",
            "key": "row Moustache",
            "text": "Moust…",
            "tone": "name",
            "x": 152.12,
            "y": 90.18093470928048,
          },
          {
            "anchor": "start",
            "key": "row Grand Daron",
            "text": "Grand…",
            "tone": "name",
            "x": 152.12,
            "y": 105.18093470928048,
          },
        ],
      }
    `);
  });

  it.each([
    [0, ['0 0', '0 1', '1 0', '1 1']],
    [90, ['1 0', '1 1', '0 0', '0 1']],
    [180, ['1 1', '1 0', '0 1', '0 0']],
    [35, ['0 0', '0 1', '1 0', '1 1']],
    [130, ['1 0', '1 1', '0 0', '0 1']],
    [220, ['1 1', '1 0', '0 1', '0 0']],
    [320, ['0 1', '0 0', '1 1', '1 0']],
  ])('paints the nearest bar last at %i°', (angle, keys) => {
    const plot = buildCrossingPlot({
      ...SMALL,
      values: [
        [1, 1],
        [1, 1],
      ],
      top: 1,
    });
    expect(layoutBars3d({ ...plot, angle }).bars.map(({ key }) => key)).toEqual(keys);
  });

  it('shows the names and the faces turned to the reader, whatever the angle', () => {
    const plot = buildCrossingPlot({ ...SMALL, values: [[1]], top: 1 });
    const views = [130, 220, 320].map((angle) => {
      const { texts, leaders, bars } = layoutBars3d({ ...plot, angle });
      return [
        ...describeTexts(texts),
        ...leaders.map(({ key, path }) => `${key} ${path}`),
        ...bars.flatMap(({ top, columnFace, rowFace }) => [top, columnFace, rowFace]),
      ];
    });
    expect(views).toMatchInlineSnapshot(`
      [
        [
          "column Lundi | Lundi | 152.1,90.7 start name",
          "column Mardi | Mardi | 152.1,105.7 start name",
          "row Grand Daron | Grand… | 47.9,91.5 end name",
          "row Moustache | Moust… | 47.9,106.5 end name",
          "column Lundi M147.1 86.4L128.5 91.4",
          "column Mardi M147.1 101.4L111.7 101.4",
          "row Grand Daron M52.9 87.2L73.1 93.8",
          "row Moustache M52.9 102.2L93.2 102.2",
          "M131.8 45.7L119.7 52.9L105.2 46.8L117.3 39.6",
          "M119.7 93.8L105.2 87.7L105.2 46.8L119.7 52.9",
          "M131.8 86.6L119.7 93.8L119.7 52.9L131.8 45.7",
        ],
        [
          "column Mardi | Mardi | 47.9,91.5 end name",
          "column Lundi | Lundi | 47.9,106.5 end name",
          "row Grand Daron | Grand… | 152.1,90.7 start name",
          "row Moustache | Moust… | 152.1,105.7 start name",
          "column Mardi M52.9 87.2L73.1 93.8",
          "column Lundi M52.9 102.2L93.2 102.2",
          "row Grand Daron M147.1 86.4L128.5 91.4",
          "row Moustache M147.1 101.4L111.7 101.4",
          "M102.8 62.9L88.3 56.9L100.5 49.6L114.9 55.7",
          "M102.8 103.9L114.9 96.6L114.9 55.7L102.8 62.9",
          "M102.8 103.9L88.3 97.8L88.3 56.9L102.8 62.9",
        ],
        [
          "column Mardi | Mardi | 152.1,91.5 start name",
          "column Lundi | Lundi | 152.1,106.5 start name",
          "row Moustache | Moust… | 47.9,90.7 end name",
          "row Grand Daron | Grand… | 47.9,105.7 end name",
          "column Mardi M147.1 87.2L126.9 93.8",
          "column Lundi M147.1 102.2L106.8 102.2",
          "row Moustache M52.9 86.4L71.5 91.4",
          "row Grand Daron M52.9 101.4L88.3 101.4",
          "M68.2 45.7L82.7 39.6L94.8 46.8L80.3 52.9",
          "M68.2 86.6L80.3 93.8L80.3 52.9L68.2 45.7",
          "M80.3 93.8L94.8 87.7L94.8 46.8L80.3 52.9",
        ],
      ]
    `);
  });

  it('leaves the bars their height in a wide chart', () => {
    const plot = buildCrossingPlot({
      ...SMALL,
      size: { width: 700, height: 150 },
      values: [[1]],
      top: 1,
    });
    const { floor, bars } = layoutBars3d({ ...plot, angle: 35 });
    expect([floor, bars[0]?.top]).toMatchInlineSnapshot(`
      [
        "M336.1 67.6L428.8 100.1L363.9 146.4L271.2 114.0",
        "M338.1 24.1L371.4 35.8L348.1 52.5L314.7 40.8",
      ]
    `);
  });

  it('counts the names that do not fit, and drops their bars', () => {
    const plot = buildCrossingPlot({
      size: { width: 340, height: 90 },
      columns: MEMBER_AXIS,
      rows: TASK_AXIS,
    });
    const { texts, leaders, bars, grid } = layoutBars3d({ ...plot, angle: 35 });
    expect(describeTexts(texts).filter((text) => text.includes('rest'))).toMatchInlineSnapshot(`
      [
        "column rest | et 5 autres | 80.2,74.8 end name",
        "row rest | et 6 autres | 259.8,74.8 start name",
      ]
    `);
    expect(leaders).toHaveLength(6);
    expect(bars).toHaveLength(9);
    expect(grid).toHaveLength(8);
  });

  it('survives a chart whose highest value is 0', () => {
    const plot = buildCrossingPlot({ ...SMALL, values: [[0, null]], top: 0 });
    expect(layoutBars3d({ ...plot, angle: 35 }).bars).toEqual([]);
  });

  it('keeps the height of a tile under 64 px for the bars, without a key', () => {
    const [low, high] = [63, 64].map((height) =>
      layoutBars3d({ ...buildCrossingPlot({ size: { width: 340, height } }), angle: 35 }),
    );
    expect(low?.heatKey).toBeNull();
    expect(high?.heatKey).not.toBeNull();
  });
});
