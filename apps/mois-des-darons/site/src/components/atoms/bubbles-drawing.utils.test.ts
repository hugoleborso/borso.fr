import { describe, expect, it } from 'vitest';
import { type BubblesPlot, layoutBubbles } from './bubbles-drawing.utils';
import {
  DAYS,
  describeNumbers,
  describeTexts,
  expectReadableTexts,
  MEMBERS,
  TASKS,
} from './chart-drawing.test-utils';
import { selectLabelSize } from './chart-labels.utils';

const PLOT_SIZES = [
  { width: 330, height: 41 },
  { width: 330, height: 56 },
  { width: 340, height: 90 },
  { width: 340, height: 210 },
  { width: 960, height: 400 },
];
const LEAST_TO_COUNT = 54;

function buildPlot(overrides: Partial<BubblesPlot> = {}): BubblesPlot {
  return {
    size: { width: 340, height: 90 },
    labelSize: 12,
    bubbles: [
      { key: 'moustache', names: ['Moustache'], x: 15, y: 300, size: 25 },
      { key: 'bricole', names: ['Bricole'], x: 5, y: 100, size: 100 },
    ],
    across: { title: 'Jours actifs', top: 15, writeValue: String },
    upward: { title: 'Points', top: 300, writeValue: String },
    sizeTitle: 'taille : réussites',
    topSize: 100,
    writeRest: (count) => `et ${count} autres`,
    ...overrides,
  };
}

function describeLayout(plot: BubblesPlot) {
  const { grid, bubbles, leaders, texts } = layoutBubbles(plot);
  return {
    grid: grid.map(({ key, isZero, ...ends }) => `${key} ${isZero} ${describeNumbers(ends)}`),
    bubbles: bubbles.map(({ key, x, y, radius }) => `${key} ${describeNumbers({ x, y, radius })}`),
    leaders: leaders.map((leader) => describeNumbers({ ...leader })),
    texts: describeTexts(texts),
  };
}

const readRadii = (width: number, height: number) =>
  layoutBubbles(
    buildPlot({
      size: { width, height },
      bubbles: [100, 25, 1].map((size) => ({ key: `${size}`, names: ['a'], x: 1, y: 1, size })),
    }),
  ).bubbles.map(({ radius }) => radius);

// @FollowsBlueprint test-pure-unit
describe('layoutBubbles', () => {
  it.each(PLOT_SIZES)('names or counts every bubble in $width x $height', (size) => {
    const labelSize = selectLabelSize(size);
    for (const categories of [MEMBERS, TASKS, DAYS]) {
      const bubbles = categories.map((category, index) => ({
        ...category,
        x: 1 + ((index * 7) % 15),
        y: 20 + ((index * 37) % 280),
        size: 10 + index * 3,
      }));
      const { texts, bubbles: placed } = layoutBubbles(buildPlot({ size, labelSize, bubbles }));
      const names = texts.filter(({ key }) => key.startsWith('name'));
      const frame = texts.filter(({ key }) => !key.startsWith('name'));
      const rest = texts.find(({ key }) => key === 'rest');
      expectReadableTexts(frame, size, labelSize);
      expectReadableTexts(names, size, labelSize);
      const counted = Number(/\d+/u.exec(rest?.text ?? '0')?.[0]);
      const hidden = size.height < LEAST_TO_COUNT ? 0 : categories.length - names.length;
      expect(counted).toBe(hidden);
      expect(names.length).toBeGreaterThan(0);
      for (const { x, y, radius } of placed) {
        expect(x + radius).toBeLessThanOrEqual(size.width);
        expect(y - radius).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('places each value on both axes, the largest bubble first', () => {
    expect(describeLayout(buildPlot())).toMatchInlineSnapshot(`
      {
        "bubbles": [
          "bricole 100 46.3 7.2",
          "moustache 231.8 7.2 4",
        ],
        "grid": [
          "upward 0 true 26.9 239 65.8 65.8",
          "upward 200 false 26.9 239 26.7 26.7",
          "across 0 true 34.1 34.1 0 73",
          "across 5 false 100 100 0 73",
          "across 10 false 165.9 165.9 0 73",
          "across 15 false 231.8 231.8 0 73",
        ],
        "leaders": [],
        "texts": [
          "upward title | ↑ Points | 249,9 start name",
          "across title | → Jours actifs | 249,23 start name",
          "size title | taille : réussites | 249,37 start name",
          "upward 200 | 200 | 20.9,31.1 end name",
          "across 5 | 5 | 100,85 middle name",
          "across 10 | 10 | 165.9,85 middle name",
          "across 15 | 15 | 231.8,85 middle name",
          "name bricole | Bricole | 110.2,50.6 start floating",
          "name moustache | Moustache | 160.5,11.5 start floating",
        ],
      }
    `);
  });

  it('gives the axis across its own line in a tall chart', () => {
    const plot = buildPlot({ size: { width: 340, height: 150 } });
    expect(describeLayout(plot)).toMatchInlineSnapshot(`
      {
        "bubbles": [
          "bricole 135.3 79 12",
          "moustache 328 29 6",
        ],
        "grid": [
          "upward 0 true 26.9 340 104 104",
          "upward 100 false 26.9 340 79 79",
          "upward 200 false 26.9 340 54 54",
          "upward 300 false 26.9 340 29 29",
          "across 0 true 38.9 38.9 17 116",
          "across 5 false 135.3 135.3 17 116",
          "across 10 false 231.6 231.6 17 116",
          "across 15 false 328 328 17 116",
        ],
        "leaders": [],
        "texts": [
          "upward title | Points, taille : réussites | 0,9 start name",
          "across title | Jours actifs | 340,145 end name",
          "upward 100 | 100 | 20.9,83.3 end name",
          "upward 200 | 200 | 20.9,58.3 end name",
          "upward 300 | 300 | 20.9,33.3 end name",
          "across 5 | 5 | 135.3,128 middle name",
          "across 10 | 10 | 231.6,128 middle name",
          "across 15 | 15 | 328,128 middle name",
          "name bricole | Bricole | 150.3,83.3 start floating",
          "name moustache | Moustache | 254.7,33.3 start floating",
        ],
      }
    `);
  });

  it('counts in a corner the names that find no place', () => {
    const bubbles = Array.from({ length: 12 }, (_, index) => ({
      key: String(index),
      names: [`Prendre rendez-vous ${index}`],
      x: 5,
      y: 100,
      size: 100,
    }));
    const { texts } = layoutBubbles(buildPlot({ size: { width: 200, height: 90 }, bubbles }));
    expect(describeTexts(texts)).toMatchInlineSnapshot(`
      [
        "upward title | ↑ Points | 120,9 start name",
        "across title | → Jours ac… | 120,23 start name",
        "size title | taille : réus… | 120,37 start name",
        "rest | et 9 autres | 120,51 start name",
        "upward 200 | 200 | 20.9,31.1 end name",
        "across 10 | 10 | 79.9,85 middle name",
        "name 0 | Pr… | 67.2,50.6 start floating",
        "name 1 | Pr… | 64.2,37.4 start floating",
        "name 2 | Pr… | 44.7,24.4 start floating",
      ]
    `);
  });

  it('keeps bubbles between their smallest and their largest size', () => {
    expect(readRadii(340, 14)).toEqual([7, 4, 4]);
    expect(readRadii(340, 60)).toEqual([7, 4, 4]);
    expect(readRadii(340, 200)).toEqual([16, 8, 4]);
    expect(readRadii(960, 400)).toEqual([26, 13, 4]);
  });

  it('makes bubbles smaller in a plot lower than the largest one', () => {
    expect(readRadii(340, 10)).toEqual([5, 4, 4]);
    expect(readRadii(340, 6)).toEqual([3, 3, 3]);
  });

  it('survives a highest value under 1, and none at all', () => {
    const low = buildPlot({
      across: { title: 'Points par réussite', top: 0.4, writeValue: String },
      upward: { title: 'Points', top: 0, writeValue: String },
      topSize: 0,
      bubbles: [{ key: 'a', names: ['a'], x: 0.4, y: 0, size: 0 }],
    });
    expect(describeLayout(low)).toMatchInlineSnapshot(`
      {
        "bubbles": [
          "a 92.1 65.8 4",
        ],
        "grid": [
          "upward 0 true 13 207.1 65.8 65.8",
          "upward 1 false 13 207.1 7.2 7.2",
          "across 0 true 20.2 20.2 0 73",
          "across 1 false 199.9 199.9 0 73",
        ],
        "leaders": [],
        "texts": [
          "upward title | ↑ Points | 217.1,9 start name",
          "across title | → Points par réussite | 217.1,23 start name",
          "size title | taille : réussites | 217.1,37 start name",
          "upward 1 | 1 | 7,11.5 end name",
          "across 1 | 1 | 199.9,85 middle name",
          "name a | a | 97,59.2 start floating",
        ],
      }
    `);
  });

  it('leaves the numbers out of a plot too low for them, and says the axes before the rest', () => {
    const { texts, grid } = layoutBubbles(buildPlot({ size: { width: 340, height: 41 } }));
    expect(texts.map(({ key }) => key)).toEqual([
      'upward title',
      'across title',
      'size title',
      'name bricole',
      'name moustache',
    ]);
    expect(grid.map(({ key }) => key)).toEqual(['upward 0', 'across 0']);
  });

  it.each([4, 7, 8, 11, 12, 14, 20, 25, 26, 32, 43])(
    'draws every bubble and every title whole at %d px high',
    (height) => {
      const { bubbles, texts, grid } = layoutBubbles(buildPlot({ size: { width: 340, height } }));
      for (const { y, radius } of bubbles) {
        expect(radius).toBeGreaterThan(0);
        expect(y - radius).toBeGreaterThanOrEqual(0);
        expect(y + radius).toBeLessThanOrEqual(height);
      }
      for (const { y1, y2 } of grid) expect(Math.max(y1, y2)).toBeLessThanOrEqual(height);
      const titles = texts.filter(({ key }) => key.endsWith('title'));
      for (const { y } of titles) expect(y + 3).toBeLessThanOrEqual(height);
    },
  );

  it.each([
    [11, []],
    [12, ['↑ Points']],
    [25, ['↑ Points']],
    [26, ['↑ Points', '→ Jours actifs']],
  ])('at %d px high, writes the titles %j', (height, written) => {
    const { texts } = layoutBubbles(buildPlot({ size: { width: 340, height } }));
    const titles = texts.filter(({ key }) => key.endsWith('title'));
    expect(titles.map(({ text }) => text)).toEqual(written);
  });

  it('gives the bubbles the whole width once no title fits beside them', () => {
    const { bubbles } = layoutBubbles(buildPlot({ size: { width: 340, height: 11 } }));
    expect(Math.max(...bubbles.map(({ x, radius }) => x + radius))).toBeGreaterThan(330);
  });

  it.each([
    [63, 2],
    [64, 4],
  ])('at %d px high, draws %d lines or more', (height, atLeast) => {
    const { grid } = layoutBubbles(buildPlot({ size: { width: 340, height } }));
    expect(grid.length).toBeGreaterThanOrEqual(atLeast);
    expect(grid.length > 2).toBe(atLeast > 2);
  });

  it.each([
    [{ width: 340, height: 149 }, '↑ Points'],
    [{ width: 340, height: 150 }, 'Points, taille : réussites'],
    [{ width: 180, height: 100 }, 'Points, taille : réussites'],
    [{ width: 181, height: 100 }, '↑ Points'],
  ])('writes its titles beside a low and wide plot, $width x $height', (size, title) => {
    expect(layoutBubbles(buildPlot({ size })).texts[0]?.text).toBe(title);
  });

  it('makes room beside the plot for the widest title, either axis', () => {
    const title = 'Tâches différentes';
    const { texts } = layoutBubbles(
      buildPlot({ upward: { title, top: 300, writeValue: String }, sizeTitle: '' }),
    );
    expect(texts[0]?.text).toBe(`↑ ${title}`);
  });

  it('writes the count of a high plot in its corner, clear of the title', () => {
    const bubbles = Array.from({ length: 30 }, (_, index) => ({
      key: String(index),
      names: [`Prendre rendez-vous ${index}`],
      x: 5,
      y: 100,
      size: 100,
    }));
    const { texts } = layoutBubbles(buildPlot({ size: { width: 200, height: 150 }, bubbles }));
    const corner = texts.filter(({ key }) => key === 'upward title' || key === 'rest');
    expect(describeTexts(corner)).toMatchInlineSnapshot(`
      [
        "upward title | Points, taille : réuss… | 0,9 start name",
        "rest | et 26 autres | 200,9 end name",
      ]
    `);
    expectReadableTexts(corner, { width: 200, height: 150 }, 12);
  });

  it('cuts a title beside the plot at two fifths of the width', () => {
    const across = { title: 'Une mesure au nom interminable', top: 15, writeValue: String };
    const { texts } = layoutBubbles(buildPlot({ size: { width: 240, height: 90 }, across }));
    const title = texts.find(({ key }) => key === 'across title');
    expect(title?.x).toBe(144);
    expect(title?.text).toMatch(/^→ Une.*…$/u);
  });

  it.each(PLOT_SIZES)('writes no name over an axis in $width x $height', (size) => {
    const labelSize = selectLabelSize(size);
    const bubbles = MEMBERS.map((member, index) => ({
      ...member,
      x: index % 3,
      y: index * 6,
      size: 20,
    }));
    const { texts, grid, bubbles: placed } = layoutBubbles(buildPlot({ size, labelSize, bubbles }));
    const [axis] = grid;
    const names = texts.filter(({ tone }) => tone === 'floating');
    expect(placed).toHaveLength(MEMBERS.length);
    expect(names.length).toBeGreaterThan(0);
    for (const { y } of names) expect(y).toBeLessThan(axis?.y1 ?? 0);
    const upwardAxis = grid.find(({ key }) => key === 'across 0');
    for (const { x } of names) expect(x).toBeGreaterThan(upwardAxis?.x1 ?? size.width);
  });

  it('keeps the largest bubble inside a plot squeezed between its titles', () => {
    expect(readRadii(100, 56)[0]).toBe(2.5);
  });
});
