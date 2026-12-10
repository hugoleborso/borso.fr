import { describe, expect, it } from 'vitest';
import type { Neighbour } from './around-layout.core';
import { cutLabel, placeNeighbours, selectFitZoom, selectMetaKey } from './around-placement.core';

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

// @FollowsBlueprint test-pure-unit
describe('placeNeighbours', () => {
  it('puts twelve or fewer on an ellipse from the top, clockwise, by role then closeness then links', () => {
    const layout = placeNeighbours(
      [
        neighbour('b', { role: 'collègue' }),
        neighbour('c', { role: 'ami·e', closeness: 3 }),
        neighbour('d', { role: 'ami·e', closeness: 3, degree: 4 }),
        neighbour('e', { role: 'ami·e', closeness: 5, isClosed: true }),
      ],
      { width: 375, height: 500 },
    );
    expect(layout.placed.map((placed) => placed.id)).toEqual(['e', 'd', 'c', 'b']);
    const [top, right] = layout.placed;
    expect(top?.x).toBeCloseTo(0);
    expect(top?.y).toBeCloseTo(-70 * 1.15);
    expect(right?.x).toBeCloseTo(70 * 0.62);
    expect(right?.y).toBeCloseTo(0);
    expect(layout).toMatchObject({
      shape: 'ring',
      totalCount: 4,
      closedCount: 1,
      clearRadius: 160,
    });
    expect(layout.shownIds).toEqual(new Set(['b', 'c', 'd', 'e']));
  });

  it('grows the ring with the count', () => {
    const twelve = Array.from({ length: 12 }, (_unused, index) => neighbour(`n${String(index)}`));
    const layout = placeNeighbours(twelve, { width: 375, height: 500 });
    expect(layout.shape).toBe('ring');
    expect(layout.placed[0]?.y).toBeCloseTo(-84 * 1.15);
    expect(layout.clearRadius).toBe(174);
  });

  it('keeps the closest in two columns past twelve, ordered by role and split left then right', () => {
    const thirty = Array.from({ length: 30 }, (_unused, index) =>
      neighbour(`n${String(index).padStart(2, '0')}`, {
        role: index % 2 === 0 ? 'ami·e' : 'collègue',
        closeness: index < 10 ? 5 : null,
        degree: index,
      }),
    );
    const layout = placeNeighbours(thirty, { width: 375, height: 300 });
    expect(layout.shape).toBe('columns');
    expect(layout.placed).toHaveLength(14);
    expect(layout.totalCount).toBe(30);
    const [firstLeft] = layout.placed;
    expect(firstLeft).toEqual({ id: 'n08', x: -37.5, y: -78, angle: Math.PI });
    const firstRight = layout.placed[7];
    expect(firstRight).toEqual({ id: 'n09', x: 37.5, y: -78, angle: 0 });
    expect(layout.placed.slice(0, 7).every((placed) => placed.x < 0)).toBe(true);
    expect(layout.shownIds.has('n29')).toBe(true);
    expect(layout.shownIds.has('n10')).toBe(false);
    expect(layout.clearRadius).toBe(195);
  });

  it('keeps at least four rows on a canvas not yet measured, and an uneven right column centred', () => {
    const many = Array.from({ length: 13 }, (_unused, index) =>
      neighbour(`m${String(index).padStart(2, '0')}`),
    );
    const layout = placeNeighbours(many, { width: 0, height: 0 });
    expect(layout.placed).toHaveLength(8);
    expect(layout.placed.map((placed) => placed.y)).toEqual([-33, -3, 27, 57, -33, -3, 27, 57]);
    expect(layout.placed[0]?.x).toBe(-34);
    expect(layout.clearRadius).toBe(150);
    const uneven = placeNeighbours(many, { width: 0, height: 300 });
    expect(uneven.placed.map((placed) => placed.y).slice(7)).toEqual([-63, -33, -3, 27, 57, 87]);
  });
});

describe('selectFitZoom', () => {
  it('keeps the columns at their own scale', () => {
    const columns = placeNeighbours(
      Array.from({ length: 20 }, (_unused, index) => neighbour(String(index))),
      { width: 375, height: 400 },
    );
    expect(selectFitZoom(columns, { width: 100, height: 400 })).toBe(1);
  });

  it('zooms a ring so the side labels and the top and bottom ones stay on the canvas', () => {
    const ring = placeNeighbours([neighbour('a'), neighbour('b'), neighbour('c'), neighbour('d')], {
      width: 375,
      height: 400,
    });
    expect(selectFitZoom(ring, { width: 375, height: 400 })).toBeCloseTo((187.5 - 150) / 43.4);
    expect(selectFitZoom(ring, { width: 1000, height: 400 })).toBeCloseTo(120 / 80.5);
  });

  it('keeps a lone neighbour 80 px from the top, so its label clears the count line', () => {
    const lone = placeNeighbours([neighbour('a')], { width: 375, height: 500 });
    const top = lone.placed[0]?.y ?? 0;
    expect(250 + top * selectFitZoom(lone, { width: 375, height: 500 })).toBeCloseTo(80);
  });

  it('stays between half and three times the scale, even with nobody around', () => {
    const lonely = placeNeighbours([], { width: 375, height: 400 });
    expect(selectFitZoom(lonely, { width: 375, height: 400 })).toBe(3);
    const ring = placeNeighbours([neighbour('a'), neighbour('b')], { width: 0, height: 0 });
    expect(selectFitZoom(ring, { width: 0, height: 0 })).toBe(0.5);
  });
});

describe('selectMetaKey', () => {
  it('adds the shown count above 12 neighbours, even when every one of them is shown', () => {
    const ring = placeNeighbours(neighbours(12), { width: 375, height: 800 });
    expect(selectMetaKey(ring)).toBe('graph.around.meta');
    const columns = placeNeighbours(neighbours(13), { width: 375, height: 800 });
    expect(columns.shownIds.size).toBe(13);
    expect(selectMetaKey(columns)).toBe('graph.around.meta-shown');
  });
});

describe('cutLabel', () => {
  it('drops a trailing parenthesis and cuts past 26 characters, or 19 when crowded', () => {
    expect(cutLabel('Alice Martin (amie de fac)', 5)).toBe('Alice Martin');
    expect(cutLabel('Association des anciens d’Atlas', 13)).toBe('Association des anciens d…');
    expect(cutLabel('Association des anciens d’Atlas', 14)).toBe('Association des an…');
    expect(cutLabel('Exactement vingt-six lettr', 5)).toBe('Exactement vingt-six lettr');
  });
});
