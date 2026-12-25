import { describe, expect, it } from 'vitest';
import { placeLabel, SHOWN_RADIUS } from './around-drawing.core';
import { type MeasureText, measureLabelHeight, measureLabelWidth } from './around-label.core';
import type { Neighbour } from './around-layout.core';
import {
  type AroundLayout,
  type CanvasSize,
  placeNeighbours,
  selectMetaKey,
} from './around-placement.core';

function neighbour(id: string, overrides: Partial<Neighbour> = {}): Neighbour {
  return {
    id,
    title: id,
    type: 'personne',
    role: 'ami·e',
    dateLine: '',
    isClosed: false,
    closeness: null,
    degree: 1,
    ...overrides,
  };
}

function neighbours(count: number): Neighbour[] {
  return Array.from({ length: count }, (_unused, index) => neighbour(String(index)));
}

const measureText: MeasureText = (text, part) => text.length * { title: 6, role: 5 }[part];
const countLetters: MeasureText = (text) => text.length;
const PHONE = { width: 375, height: 300 };
const COUNT_LINE_BOTTOM = 36;
const WIDTH_BEFORE_ANCHOR = { left: 0, center: 0.5, right: 1 } as const;

function longNeighbours(count: number): Neighbour[] {
  return Array.from({ length: count }, (_unused, index) =>
    neighbour(String(index), {
      title: 'Alexandre-Emmanuel de Montgolfier',
      role: 'sous sa responsabilité',
      dateLine: 'depuis sept. 2026',
    }),
  );
}

function readBoxes(layout: AroundLayout, canvas: CanvasSize) {
  return layout.placed.map((place) => {
    const label = layout.labelById.get(place.id);
    if (label === undefined) throw new Error('no label');
    const height = measureLabelHeight(label);
    const width = measureLabelWidth(label, measureText);
    const anchor = placeLabel(place, place, SHOWN_RADIUS, height, layout.zoom);
    const left =
      canvas.width / 2 + anchor.x * layout.zoom - width * WIDTH_BEFORE_ANCHOR[anchor.align];
    const top = canvas.height / 2 + anchor.y * layout.zoom;
    return { left, right: left + width, top, bottom: top + height };
  });
}

function readCutOrTouchingLabels(layout: AroundLayout, canvas: CanvasSize) {
  const boxes = readBoxes(layout, canvas);
  const cut = boxes.filter(
    (box) =>
      box.left < 0 ||
      box.right > canvas.width ||
      box.top < COUNT_LINE_BOTTOM ||
      box.bottom > canvas.height,
  );
  const touching = boxes.flatMap((box, index) =>
    boxes
      .slice(index + 1)
      .filter(
        (other) =>
          box.left < other.right &&
          other.left < box.right &&
          box.top < other.bottom &&
          other.top < box.bottom,
      ),
  );
  return [...cut, ...touching];
}

// @FollowsBlueprint test-pure-unit
describe('placeNeighbours', () => {
  it('puts a few on an ellipse from the top, clockwise, by role then closeness then links', () => {
    const layout = placeNeighbours(
      [
        neighbour('b', { role: 'collègue' }),
        neighbour('c', { role: 'ami·e', closeness: 3 }),
        neighbour('d', { role: 'ami·e', closeness: 3, degree: 4 }),
        neighbour('e', { role: 'ami·e', closeness: 5, isClosed: true }),
      ],
      { width: 375, height: 500 },
      measureText,
    );
    expect(layout.placed.map((placed) => placed.id)).toEqual(['e', 'd', 'c', 'b']);
    const [top, right] = layout.placed;
    expect(top?.x).toBeCloseTo(0);
    expect(top?.y).toBeCloseTo(-70 * 1.15);
    expect(right?.x).toBeCloseTo(70 * 0.62);
    expect(right?.y).toBeCloseTo(0);
    expect(layout).toMatchObject({ totalCount: 4, closedCount: 1, clearRadius: 160 });
    expect(layout.shownIds).toEqual(new Set(['b', 'c', 'd', 'e']));
  });

  it('grows the ring with the count, up to twelve', () => {
    const layout = placeNeighbours(neighbours(12), { width: 375, height: 500 }, measureText);
    expect(layout.placed[0]?.x).toBeCloseTo(0);
    expect(layout.placed[0]?.y).toBeCloseTo(-84 * 1.15);
    expect(layout.clearRadius).toBe(174);
    const thirteen = placeNeighbours(neighbours(13), { width: 375, height: 500 }, measureText);
    expect(new Set(thirteen.placed.map((placed) => placed.x))).toEqual(new Set([-34, 34]));
  });

  it.each([1, 2, 4, 5, 8, 12, 13, 20])(
    'keeps every label whole and apart on a phone, long names included, with %i of them',
    (count) => {
      const long = placeNeighbours(longNeighbours(count), PHONE, measureText);
      expect(readCutOrTouchingLabels(long, PHONE)).toEqual([]);
      const short = placeNeighbours(neighbours(count), PHONE, measureText);
      expect(readCutOrTouchingLabels(short, PHONE)).toEqual([]);
    },
  );

  it('gives the label of a side neighbour all the room up to 4 px from the edge', () => {
    const wrapRight = (title: string) => {
      const names = [neighbour('a'), neighbour('b', { title }), neighbour('c'), neighbour('d')];
      const layout = placeNeighbours(names, { width: 375, height: 500 }, countLetters);
      expect(layout.placed[1]?.x).toBeCloseTo(43.4);
      return layout.labelById.get('b')?.titleLines.length;
    };
    expect(wrapRight(`${'a'.repeat(68)} ${'b'.repeat(68)}`)).toBe(1);
    expect(wrapRight(`${'a'.repeat(68)} ${'b'.repeat(69)}`)).toBe(2);
  });

  it('leaves the ring when a small canvas brings its labels together', () => {
    const small = { width: 375, height: 200 };
    const layout = placeNeighbours(neighbours(12), small, measureText);
    expect(new Set(layout.placed.map((placed) => placed.x))).toEqual(new Set([-34, 34]));
  });

  it('draws no ring past twelve, however large the canvas', () => {
    const large = { width: 1000, height: 1200 };
    const layout = placeNeighbours(neighbours(13), large, measureText);
    expect(new Set(layout.placed.map((placed) => placed.x))).toEqual(new Set([-345, 345]));
  });

  it('keeps the picked neighbour drawn, in its own order, when the canvas has no room for all', () => {
    const small = { width: 375, height: 200 };
    const readIds = (pickedId: string | null) =>
      placeNeighbours(neighbours(13), small, measureText, pickedId).placed.map(({ id }) => id);
    const unpicked = readIds(null);
    expect(unpicked).not.toContain('12');
    expect(readIds('12')).toEqual([...unpicked.slice(0, -1), '12']);
  });

  it('fills a column up to the last pixel of the canvas', () => {
    const plain = Array.from({ length: 14 }, (_unused, index) =>
      neighbour(String(index), { role: '' }),
    );
    const readShown = (height: number) =>
      placeNeighbours(plain, { width: 375, height }, measureText).placed.length;
    const sevenRows = Array.from({ length: 7 }).reduce<number>(
      (height) => height + 11 * 1.15 + 6,
      0,
    );
    expect(readShown(36 + sevenRows)).toBe(14);
    expect(readShown(36 + sevenRows - 0.1)).toBe(12);
  });

  it('leaves the ring for two columns when two labels would touch', () => {
    const layout = placeNeighbours(longNeighbours(8), PHONE, measureText);
    expect(new Set(layout.placed.map((placed) => placed.x))).toEqual(new Set([-34, 34]));
    expect(layout.shownIds.size).toBe(8);
  });

  it('keeps the closest in two columns, as many as fit, by role and split left then right', () => {
    const thirty = Array.from({ length: 30 }, (_unused, index) =>
      neighbour(`n${String(index).padStart(2, '0')}`, {
        role: index % 2 === 0 ? 'ami·e' : 'collègue',
        closeness: index < 10 ? 5 : null,
        degree: index,
      }),
    );
    const layout = placeNeighbours(thirty, PHONE, measureText);
    expect(layout.placed).toHaveLength(16);
    expect(layout.totalCount).toBe(30);
    expect(layout.zoom).toBe(1);
    const [firstLeft, secondLeft] = layout.placed;
    expect(firstLeft).toMatchObject({ id: 'n08', x: -34, angle: Math.PI });
    expect(firstLeft?.y).toBeCloseTo((36 - 8 * 31.3) / 2 + 6.6);
    expect((secondLeft?.y ?? 0) - (firstLeft?.y ?? 0)).toBeCloseTo(31.3);
    expect(layout.placed[8]).toMatchObject({ id: 'n09', x: 34, angle: 0 });
    expect(layout.placed.slice(0, 8).every((placed) => placed.x < 0)).toBe(true);
    expect(layout.shownIds.has('n29')).toBe(true);
    expect(layout.shownIds.has('n10')).toBe(false);
    expect(layout.clearRadius).toBeCloseTo(4 * 31.3 + 90);
  });

  it('spreads the columns on a wide canvas, and centres a shorter right column', () => {
    const layout = placeNeighbours(neighbours(13), { width: 640, height: 300 }, measureText);
    expect(layout.placed[0]?.x).toBe(-165);
    expect(layout.clearRadius).toBe(255);
    expect(layout.placed[7]?.y).toBeCloseTo((36 - 6 * 31.3) / 2 + 6.6);
  });

  it('shows two on a canvas not yet measured', () => {
    expect(
      placeNeighbours(neighbours(13), { width: 0, height: 0 }, measureText).placed,
    ).toHaveLength(2);
  });
});

describe('the zoom of the map', () => {
  it('keeps the side labels and the top and bottom ones of a ring on the canvas', () => {
    const narrow = placeNeighbours(neighbours(4), { width: 375, height: 400 }, measureText);
    expect(narrow.zoom).toBeCloseTo((187.5 - 150) / 43.4);
    const wide = placeNeighbours(neighbours(4), { width: 1000, height: 400 }, measureText);
    expect(wide.zoom).toBeCloseTo(120 / 80.5);
  });

  it('keeps a lone neighbour 80 px from the top, so its label clears the count line', () => {
    const lone = placeNeighbours([neighbour('a')], { width: 375, height: 500 }, measureText);
    expect(250 + (lone.placed[0]?.y ?? 0) * lone.zoom).toBeCloseTo(80);
  });

  it('stays between half and three times the scale, even with nobody around', () => {
    expect(placeNeighbours([], { width: 375, height: 400 }, measureText).zoom).toBe(3);
    expect(placeNeighbours([], { width: 0, height: 0 }, measureText).zoom).toBe(0.5);
  });
});

describe('selectMetaKey', () => {
  it('adds the shown count above 12 neighbours, or when one is left out', () => {
    const tall = { width: 375, height: 800 };
    expect(selectMetaKey(placeNeighbours(neighbours(12), tall, measureText))).toBe(
      'graph.around.meta',
    );
    const thirteen = placeNeighbours(neighbours(13), tall, measureText);
    expect(thirteen.shownIds.size).toBe(13);
    expect(selectMetaKey(thirteen)).toBe('graph.around.meta-shown');
    const cut = placeNeighbours(longNeighbours(12), PHONE, measureText);
    expect(cut.shownIds.size).toBeLessThan(12);
    expect(selectMetaKey(cut)).toBe('graph.around.meta-shown');
  });
});
