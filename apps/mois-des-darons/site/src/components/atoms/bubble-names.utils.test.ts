import { describe, expect, it } from 'vitest';
import { type PlacedBubble, placeEveryName } from './bubble-names.utils';
import { describeNumbers, describeTexts } from './chart-drawing.test-utils';

const BOUNDS = { left: 0, right: 200, top: 0, bottom: 100 };

function buildBubble(overrides: Partial<PlacedBubble> = {}): PlacedBubble {
  return { key: 'a', names: ['Bricole'], x: 100, y: 50, radius: 10, ...overrides };
}

const CREW = ['Bricole', 'Moustache', 'Daron'];

function scatter(spots: readonly (readonly [number, number])[]): readonly PlacedBubble[] {
  return spots.map(([across, down], index) =>
    buildBubble({
      key: String(index),
      names: CREW.slice(index, index + 1),
      x: across,
      y: down,
      radius: 8,
    }),
  );
}

function describeNames(bubbles: readonly PlacedBubble[], bounds = BOUNDS, labelSize = 12) {
  return placeEveryName(bubbles, bounds, labelSize).map(
    ({ text, box, leader }) =>
      `${describeTexts([text]).join()} [${describeNumbers({ ...box })}]${
        leader === null ? '' : ` from ${describeNumbers({ ...leader })}`
      }`,
  );
}

// @FollowsBlueprint test-pure-unit
describe('placeEveryName', () => {
  it('writes a name beside its bubble', () => {
    expect(describeNames([buildBubble()])).toMatchInlineSnapshot(`
      [
        "name a | Bricole | 113,54.3 start floating [111 155.4 44 56]",
      ]
    `);
  });

  it('writes a name inside a bubble that holds it', () => {
    const bubble = buildBubble({ names: ['12 janvier', '12'], radius: 9 });
    expect(describeNames([bubble], { ...BOUNDS, left: 85, right: 115 })).toMatchInlineSnapshot(`
      [
        "name a | 12 | 100,54.3 middle on-dark [93 107 44 56]",
      ]
    `);
    expect(describeNames([buildBubble({ names: ['12'], radius: 7 })])).toMatchInlineSnapshot(`
      [
        "name a | 12 | 110,54.3 start floating [108 125.9 44 56]",
      ]
    `);
  });

  it('keeps names off the other bubbles, and off each other', () => {
    const cluster = ['Moustache', 'Perceuse', 'Pantoufle', 'Claquette'].map((name, index) =>
      buildBubble({ key: name, names: [name], x: 90 + index * 12, y: 50 + (index % 2) * 10 }),
    );
    expect(describeNames(cluster)).toMatchInlineSnapshot(`
      [
        "name Moustache | Moustache | 12.7,54.3 start floating [10.7 79 44 56]",
        "name Perceuse | Perceuse | 35.5,73.1 start floating [33.5 92.4 62.8 74.8]",
        "name Pantoufle | Pantoufle | 125.6,45.5 start floating [123.6 182.9 35.2 47.2]",
        "name Claquette | Claquette | 139,64.3 start floating [137 196.3 54 66]",
      ]
    `);
  });

  it('never crosses a name with the leader of the next one', () => {
    const bubbles = scatter([
      [55, 15],
      [35, 10],
    ]);
    expect(describeNames(bubbles, { ...BOUNDS, right: 100, bottom: 50 })).toMatchInlineSnapshot(`
      [
        "name 0 | Bric… | 62.8,33.1 start floating [60.8 99.5 22.8 34.8]",
        "name 1 | Mou… | 2.5,30.2 start floating [0.5 41.3 19.8 31.8]",
      ]
    `);
  });

  it('never writes a name over the leader of an earlier one', () => {
    const bubbles = scatter([
      [60, 35],
      [30, 20],
    ]);
    expect(describeNames(bubbles, { ...BOUNDS, right: 100, bottom: 60 })).toMatchInlineSnapshot(`
      [
        "name 1 | Moustache | 27.8,58 start floating [25.8 94.1 47.7 59.7] from 1 33.6 27.2 43.9 47.7",
        "name 0 | Bricole | 54.8,23.5 start floating [52.8 97.2 13.2 25.2]",
      ]
    `);
  });

  it('starts over with the names it could not place', () => {
    const bubbles = scatter([
      [85, 20],
      [90, 15],
    ]);
    expect(describeNames(bubbles, { ...BOUNDS, right: 120, bottom: 60 })).toMatchInlineSnapshot(`
      [
        "name 1 | Moustache | 5.3,12.7 start floating [3.3 71.6 2.4 14.4] from 1 82.2 13.1 69.6 9.9",
        "name 0 | Bricole | 33.9,28.5 start floating [31.9 76.3 18.2 30.2]",
      ]
    `);
  });

  it('stops trying after a few rounds, with the most names it placed', () => {
    const bubbles = scatter([
      [45, 15],
      [115, 25],
      [105, 25],
    ]);
    expect(describeNames(bubbles, { ...BOUNDS, right: 140, bottom: 40 })).toMatchInlineSnapshot(`
      [
        "name 2 | Daron | 60,29.3 start floating [58 96 19 31]",
        "name 1 | Moustache | 61.8,13.5 start floating [59.8 128.2 3.2 15.2]",
        "name 0 | Bricole | 9.8,35.2 start floating [7.8 52.2 24.8 36.8]",
      ]
    `);
  });

  it('keeps the first places when starting over names no more', () => {
    const bubbles = scatter([
      [20, 15],
      [65, 15],
    ]);
    expect(describeNames(bubbles, { ...BOUNDS, right: 80, bottom: 30 })).toMatchInlineSnapshot(`
      [
        "name 0 | B… | 31,19.3 start floating [29 53.3 9 21]",
      ]
    `);
  });

  it('keeps the longest names when shorter ones find no more places', () => {
    const bubbles = scatter([
      [15, 15],
      [40, 15],
    ]);
    expect(describeNames(bubbles, { ...BOUNDS, right: 60, bottom: 50 })).toMatchInlineSnapshot(`
      [
        "name 0 | Bricole | 9.8,35.2 start floating [7.8 52.2 24.8 36.8]",
      ]
    `);
  });

  it('shortens every name alike until all of them fit', () => {
    const days = [40, 60].map((center, index) =>
      buildBubble({
        key: `${index}`,
        names: [`${index + 1} janvier`, `${index + 1}`],
        x: center,
        radius: 5,
      }),
    );
    const narrow = { left: 20, right: 80, top: 40, bottom: 60 };
    expect(describeNames(days, narrow)).toMatchInlineSnapshot(`
      [
        "name 0 | 1 | 25,54.3 start floating [23 34 44 56]",
        "name 1 | 2 | 68,54.3 start floating [66 77 44 56]",
      ]
    `);
  });

  it('cuts a long name, then leaves out what still finds no place', () => {
    const bubble = buildBubble({ names: ['Prendre rendez-vous chez le dentiste'] });
    expect(describeNames([bubble])).toMatchInlineSnapshot(`
      [
        "name a | Prendre ren… | 113,54.3 start floating [111 192.9 44 56]",
      ]
    `);
    const tight = { left: 40, right: 160, top: 40, bottom: 60 };
    expect(describeNames([bubble], tight)).toMatchInlineSnapshot(`
      [
        "name a | Pr… | 113,54.3 start floating [111 139.5 44 56]",
      ]
    `);
    expect(describeNames([bubble], { left: 90, right: 110, top: 40, bottom: 60 })).toEqual([]);
  });

  it('writes nothing for a value without a name, and nothing without a bubble', () => {
    expect(describeNames([buildBubble({ names: [] })])).toMatchInlineSnapshot(`
      [
        "name a |  | 100,54.3 middle on-dark [100 100 44 56]",
      ]
    `);
    expect(describeNames([])).toEqual([]);
  });

  it('lets two names touch without a gap, and a name touch a bubble', () => {
    const stacked = ['a', 'b'].map((key, index) =>
      buildBubble({ key, y: 44 + index * 12, radius: 4 }),
    );
    expect(describeNames(stacked)).toMatchInlineSnapshot(`
      [
        "name a | Bricole | 107,48.3 start floating [105 149.4 38 50]",
        "name b | Bricole | 107,60.3 start floating [105 149.4 50 62]",
      ]
    `);
    const above = buildBubble({ key: 'above', names: ['Bas'], x: 130, y: 72, radius: 16 });
    expect(describeNames([buildBubble(), above])).toMatchInlineSnapshot(`
      [
        "name a | Bricole | 113,54.3 start floating [111 155.4 44 56]",
        "name above | Bas | 130,76.3 middle on-dark [118.6 141.4 66 78]",
      ]
    `);
  });

  it('fills its bounds to the edge', () => {
    const exact = { left: 0, right: 200, top: 44, bottom: 56 };
    expect(describeNames([buildBubble()], exact)).toHaveLength(1);
  });

  it('writes inside a bubble only what no other bubble covers', () => {
    const wide = buildBubble({ names: ['1'], x: 100, y: 50, radius: 10 });
    expect(describeNames([wide], BOUNDS, 17)[0]).toContain('on-dark');
    expect(describeNames([wide], BOUNDS, 17.1)[0]).toContain('floating');
    const over = buildBubble({ key: 'b', names: ['2'], x: 104, y: 50, radius: 10 });
    expect(describeNames([wide, over])).toMatchInlineSnapshot(`
      [
        "name a | 1 | 80,54.3 start floating [78 89 44 56]",
        "name b | 2 | 117,54.3 start floating [115 126 44 56]",
      ]
    `);
  });
});
