import { describe, expect, it } from 'vitest';
import { type BubblesPlot, layoutBubbles } from './bubbles-drawing.utils';
import {
  CHART_SIZES,
  DAYS,
  describeNumbers,
  describeTexts,
  expectReadableTexts,
  MEMBERS,
  TASKS,
} from './chart-drawing.test-utils';
import { measureText, selectLabelSize } from './chart-labels.utils';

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
  it.each(CHART_SIZES)('names or counts every bubble in $width x $height', (size) => {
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
      expect(names.length + Number(/\d+/u.exec(rest?.text ?? '0')?.[0])).toBe(categories.length);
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
          "bricole 133.7 51.9 7.2",
          "moustache 332.8 24.2 4",
        ],
        "grid": [
          "upward 0 true 26.9 340 65.8 65.8",
          "upward 200 false 26.9 340 38.1 38.1",
          "across 0 true 34.1 34.1 17 73",
          "across 5 false 133.7 133.7 17 73",
          "across 10 false 233.2 233.2 17 73",
          "across 15 false 332.8 332.8 17 73",
        ],
        "leaders": [],
        "texts": [
          "upward title | Points, taille : réussites | 0,9 start name",
          "across title | Jours actifs | 340,85 end name",
          "upward 200 | 200 | 20.9,42.4 end name",
          "across 5 | 5 | 133.7,85 middle name",
          "across 10 | 10 | 233.2,85 middle name",
          "name bricole | Bricole | 143.9,56.3 start floating",
          "name moustache | Moustache | 261.5,28.5 start floating",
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
        "upward title | Points, taille : réussit… | 0,9 start name",
        "across title | Jours actifs | 200,85 end name",
        "upward 200 | 200 | 20.9,42.4 end name",
        "across 5 | 5 | 87,85 middle name",
        "name 0 | Pren… | 97.2,56.3 start floating",
        "name 1 | Pren… | 38.4,56.3 start floating",
        "name 2 | Pren… | 94.2,69.5 start floating",
        "name 3 | Pren… | 41.4,69.5 start floating",
        "name 4 | Pren… | 94.2,43 start floating",
        "name 5 | Pren… | 41.4,43 start floating",
        "name 6 | Pren… | 67.8,30.1 start floating",
        "rest | et 5 autres | 200,9 end name",
      ]
    `);
  });

  it('keeps bubbles between their smallest and their largest size', () => {
    expect(readRadii(340, 60)).toEqual([7, 4, 4]);
    expect(readRadii(340, 200)).toEqual([16, 8, 4]);
    expect(readRadii(960, 400)).toEqual([26, 13, 4]);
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
          "a 145.2 65.8 4",
        ],
        "grid": [
          "upward 0 true 13 340 65.8 65.8",
          "upward 1 false 13 340 24.2 24.2",
          "across 0 true 20.2 20.2 17 73",
          "across 1 false 332.8 332.8 17 73",
        ],
        "leaders": [],
        "texts": [
          "upward title | Points, taille : réussites | 0,9 start name",
          "across title | Points par réussite | 340,85 end name",
          "upward 1 | 1 | 7,28.5 end name",
          "name a | a | 152.2,70.1 start floating",
        ],
      }
    `);
  });

  it('writes the values across that leave a gap before the title they share a line with', () => {
    const across = {
      title: 'Jours actifs',
      top: 15,
      writeValue: (value: number) => `${value} jours`,
    };
    const titleWidth = measureText(across.title, 12);
    for (let width = 155; width < 420; width += 1) {
      const plot = buildPlot({ size: { width, height: 90 }, across });
      const { grid, texts } = layoutBubbles(plot);
      const ticks = grid.filter(({ key, isZero }) => key.startsWith('across') && !isZero);
      const fitting = ticks.filter(({ key, x1 }) => {
        const name = across.writeValue(Number(key.split(' ')[1]));
        return x1 + measureText(name, 12) / 2 + 6 <= width - titleWidth;
      });
      const written = texts.filter(({ key }) => /^across \d/u.test(key));
      expect(written.map(({ key }) => key)).toEqual(fitting.map(({ key }) => key));
    }
  });

  it('writes a value whose gap before the title is exact', () => {
    const plot = buildPlot({
      size: { width: 72, height: 60 },
      bubbles: [],
      across: { title: 'Jour', top: 10, writeValue: () => '' },
      upward: { title: '', top: 10, writeValue: () => '' },
    });
    expect(layoutBubbles(plot).texts.map(({ key }) => key)).toContain('across 5');
  });
});
