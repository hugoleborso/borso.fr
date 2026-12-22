import { describe, expect, it } from 'vitest';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import { isOverlapping, measureGap, measureOverlap, type TagBox } from './figure-box.utils';
import {
  isMostlyAtSea,
  measurePortTagWidth,
  placePortTag,
  PORT_COIN_RADIUS,
  PORT_TAG_HEIGHT,
} from './port-tag-placing.core';

const PRECISION = 9;

// @FollowsBlueprint test-pure-unit
describe('placePortTag', () => {
  const roomy = { left: -5, top: -5, width: 10, height: 10 };
  const gap = PORT_COIN_RADIUS + 0.1 * HEX_RADIUS;
  const genericWidth = 0.6 * HEX_RADIUS;

  it('sizes a tag by what it says', () => {
    expect(measurePortTagWidth({ kind: 'generic' })).toBeCloseTo(genericWidth, PRECISION);
    expect(measurePortTagWidth({ kind: 'resource', resource: 'ore' })).toBeCloseTo(
      0.9 * HEX_RADIUS,
      PRECISION,
    );
  });

  it('sets the tag a small gap beyond the coin on the side away from the land', () => {
    const place = (land: { x: number; y: number }) =>
      placePortTag({
        coin: { x: 0, y: 0 },
        width: genericWidth,
        bounds: roomy,
        landCentres: [land],
        taken: [],
      });
    const above = place({ x: 0, y: 1 });
    const below = place({ x: 0, y: -1 });
    const right = place({ x: -1, y: 0 });
    const left = place({ x: 1, y: 0 });
    expect([above.x, below.x, right.y, left.y]).toEqual([0, 0, 0, 0]);
    expect(above.y).toBeCloseTo(-(gap + PORT_TAG_HEIGHT / 2), PRECISION);
    expect(below.y).toBeCloseTo(gap + PORT_TAG_HEIGHT / 2, PRECISION);
    expect(right.x).toBeCloseTo(gap + genericWidth / 2, PRECISION);
    expect(left.x).toBeCloseTo(-(gap + genericWidth / 2), PRECISION);
  });

  it('measures the room from the nearest land, not the farthest', () => {
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width: genericWidth,
      bounds: roomy,
      landCentres: [
        { x: 0, y: 1 },
        { x: 0, y: -3 },
      ],
      taken: [],
    });
    expect(tag.y).toBeLessThan(0);
  });

  it('makes a resource tag wider than a generic one', () => {
    expect(measurePortTagWidth({ kind: 'resource', resource: 'wool' })).toBeGreaterThan(
      measurePortTagWidth({ kind: 'generic' }),
    );
  });

  it('puts the tag on the side of the coin farthest from the land', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [],
    });
    expect(tag.x).toBeCloseTo(0, PRECISION);
    expect(tag.y).toBeLessThan(-PORT_COIN_RADIUS);
  });

  it('keeps the tag inside the frame when the far side has no room', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const tight = { left: -2, top: -0.3, width: 4, height: 2 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: tight,
      landCentres: [{ x: 0, y: 1 }],
      taken: [],
    });
    expect(tag.y).toBeCloseTo(0, PRECISION);
    expect(Math.abs(tag.x)).toBeGreaterThan(PORT_COIN_RADIUS);
  });

  it('moves the tag off a side another port already holds', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const coin = { x: 0, y: 0 };
    const free = placePortTag({
      coin,
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [],
    });
    const blocked = placePortTag({
      coin,
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [{ centre: free, width, height: PORT_TAG_HEIGHT }],
    });
    expect(blocked).not.toEqual(free);
    expect(
      isOverlapping(
        { centre: blocked, width, height: PORT_TAG_HEIGHT },
        { centre: free, width, height: PORT_TAG_HEIGHT },
      ),
    ).toBe(false);
  });

  it('keeps an overlapping side inside the frame over a free side outside it', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const tight = { left: -2, top: -0.3, width: 4, height: 2 };
    const everything = { centre: { x: 0, y: 0 }, width: 10, height: 10 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: tight,
      landCentres: [{ x: 0, y: 1 }],
      taken: [everything],
    });
    expect(tag.y).toBeCloseTo(0, PRECISION);
  });

  it.each([
    { edge: 'left', coinAcross: -0.9, expected: -0.7 },
    { edge: 'right', coinAcross: 0.9, expected: 0.7 },
  ])('slides a tag along its coin to stay inside the $edge edge', ({ coinAcross, expected }) => {
    const tag = placePortTag({
      coin: { x: coinAcross, y: 0 },
      width: 0.6,
      bounds: { left: -1, top: -5, width: 2, height: 10 },
      landCentres: [{ x: 0, y: 1 }],
      taken: [{ centre: { x: 0, y: 0 }, width: 2, height: PORT_COIN_RADIUS }],
    });
    expect(tag.x).toBeCloseTo(expected, PRECISION);
    expect(tag.y).toBeLessThan(-PORT_COIN_RADIUS);
  });

  it('takes the side with the fewest things on it when none is free', () => {
    const width = measurePortTagWidth({ kind: 'generic' });
    const everything = { centre: { x: 0, y: 0 }, width: 10, height: 10 };
    const above = { centre: { x: 0, y: -1 }, width: 10, height: 2 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width,
      bounds: roomy,
      landCentres: [{ x: 0, y: 1 }],
      taken: [everything, above],
    });
    expect(tag.x).toBeCloseTo(0, PRECISION);
    expect(tag.y).toBeGreaterThan(PORT_COIN_RADIUS);
  });

  describe('with no free side', () => {
    const coin = { x: 0, y: 0 };
    const width = measurePortTagWidth({ kind: 'generic' });
    const around = { centre: coin, width: 1.3, height: 1.1 };
    const boxAt = (centre: Point) => ({ centre, width, height: PORT_TAG_HEIGHT });
    const request = { coin, width, bounds: roomy, landCentres: [], taken: [around] };

    it('steps farther from the coin to a spot that covers nothing', () => {
      const tag = placePortTag(request);
      expect(isOverlapping(boxAt(tag), around)).toBe(false);
      expect(Math.hypot(tag.x, tag.y)).toBeLessThan(1.2);
    });

    it('covers a piece rather than a number', () => {
      const everywhere = { centre: coin, width: 20, height: 20 };
      const numbers = [{ centre: { x: 0, y: 1 }, width: 20, height: 2 }];
      const tag = placePortTag({ ...request, taken: [everywhere], numbers });
      expect(tag.y).toBeLessThan(0);
      expect(numbers.some((box) => isOverlapping(boxAt(tag), box))).toBe(false);
    });

    it('stays nearer its own coin than another one', () => {
      const alone = placePortTag(request);
      const coins = [coin, { x: alone.x, y: alone.y }];
      const tag = placePortTag({ ...request, coins });
      expect(tag).not.toEqual(alone);
    });

    it('takes the land beside its coin rather than the sea far from it', () => {
      const land = [{ x: 0, y: 0 }];
      const tight = { centre: coin, width: 0.5, height: 0.5 };
      const tag = placePortTag({ ...request, taken: [tight], landCentres: land });
      expect(Math.hypot(tag.x, tag.y)).toBeLessThan(1);
    });
  });

  it('prefers a free side at sea to one that lies on a tile', () => {
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width: genericWidth,
      bounds: roomy,
      landCentres: [
        { x: 0, y: -0.7 },
        { x: 0.75, y: 0 },
        { x: -0.75, y: 0 },
        { x: 0, y: 1.1 },
      ],
      taken: [],
    });
    expect(tag.x).toBeCloseTo(0, PRECISION);
    expect(tag.y).toBeGreaterThan(0);
  });

  it('clamps the tag below the coin when no side has room', () => {
    const cramped = { left: -0.1, top: -0.1, width: 0.2, height: 0.2 };
    const tag = placePortTag({
      coin: { x: 0, y: 0 },
      width: 1,
      bounds: cramped,
      landCentres: [],
      taken: [],
    });
    expect(tag.y).toBeCloseTo(0.1 - PORT_TAG_HEIGHT / 2, PRECISION);
  });
});

describe('isMostlyAtSea', () => {
  it('lets a quarter of a tag lie on land, and no more', () => {
    const land = [{ x: 0, y: 0 }];
    const quarter = { centre: { x: 0, y: 0 }, width: 1.6, height: 1.6 };
    expect(isMostlyAtSea(quarter, land)).toBe(true);
    expect(isMostlyAtSea({ ...quarter, width: 1.5 }, land)).toBe(false);
    expect(isMostlyAtSea({ ...quarter, centre: { x: 3, y: 0 } }, land)).toBe(true);
  });
});

describe('placePortTag around a coin whose four sides are held', () => {
  const coin = { x: 7, y: -4 };
  const origin = { x: 0, y: 0 };
  const width = 0.5;
  const height = 0.25;
  const bounds = { left: -20, top: -20, width: 40, height: 40 };
  const request = { coin, width, height, bounds, landCentres: [] };
  const wall = (across: number, down: number): TagBox => ({
    centre: { x: coin.x + across, y: coin.y + down },
    width: 10,
    height: 10,
  });
  const far = 5;
  const near = 0.6;

  it.each([
    { side: 'right', taken: wall(near - far, 0), axis: 'y' },
    { side: 'left', taken: wall(far - near, 0), axis: 'y' },
    { side: 'below', taken: wall(0, near - far), axis: 'x' },
    { side: 'above', taken: wall(0, far - near), axis: 'x' },
  ] as const)('goes straight to the $side when only that way is free', ({ taken, axis }) => {
    const tag = placePortTag({ ...request, taken: [taken] });
    expect(isOverlapping({ centre: tag, width, height }, taken)).toBe(false);
    expect(tag[axis]).toBeCloseTo(coin[axis], PRECISION);
  });

  it('touches the edge of the frame when that is the only room left', () => {
    const taken = [wall(far - 0.4, 0)];
    const left = coin.x - 0.4 - width;
    const tight = { ...bounds, left, width: 20 };
    const tag = placePortTag({ ...request, bounds: tight, taken });
    expect(tag.x).toBeCloseTo(left + width / 2, PRECISION);
  });

  it('covers least when every spot covers something', () => {
    const taken = [wall(near - far, 0), wall(far + near, 0), wall(far + near + 0.4, 0)];
    const tag = placePortTag({ ...request, taken });
    expect(tag.x).toBeLessThan(coin.x + near + width / 2);
  });

  it.each([
    { free: 'both sides', taken: { centre: origin, width: 1.2, height: 40 }, axis: 'x' },
    { free: 'above and below', taken: { centre: origin, width: 40, height: 1.2 }, axis: 'y' },
  ] as const)('always takes the same one of two equal spots: $free', ({ taken, axis }) => {
    const tag = placePortTag({ ...request, coin: origin, taken: [taken] });
    expect(tag[axis]).toBeGreaterThan(0);
  });

  it('leaves the spots that read as the rate of the ports below', () => {
    const held = { centre: coin, width: 1.2, height: 1.2 };
    const others = [-1, -0.5, 0, 0.5, 1].map((across) => ({
      x: coin.x + across,
      y: coin.y + 0.9,
    }));
    const tag = placePortTag({ ...request, taken: [held], coins: [coin, ...others] });
    const box = { centre: tag, width, height };
    const nearer = others.filter((other) => measureGap(box, other) < measureGap(box, coin));
    expect(nearer).toEqual([]);
  });

  it('keeps a spot as near its own coin as another one', () => {
    const taken = [{ centre: { x: near - far, y: 0 }, width: 10, height: 10 }];
    const alone = placePortTag({ ...request, coin: origin, taken });
    const mirrored = { x: alone.x * 2, y: alone.y * 2 };
    const tag = placePortTag({ ...request, coin: origin, taken, coins: [origin, mirrored] });
    expect(tag).toEqual(alone);
  });

  it('goes a little farther to lie at sea', () => {
    const landCentres = [-0.1, 0.1].flatMap((across) =>
      [-0.1, 0.1].map((down) => ({ x: coin.x + across, y: coin.y + down })),
    );
    const taken = [{ centre: coin, width: 0.4, height: 0.4 }];
    const tag = placePortTag({ ...request, landCentres, taken });
    const land = { centre: coin, width: 1, height: 1 };
    expect(measureOverlap({ centre: tag, width, height }, land)).toBeLessThan(width * height * 0.2);
  });

  it('stays on the land beside its coin when the sea is a whole tile away', () => {
    const landCentres = [-0.8, 0, 0.8].flatMap((across) =>
      [-0.8, 0, 0.8].map((down) => ({ x: coin.x + across, y: coin.y + down })),
    );
    const taken = [{ centre: coin, width: 0.4, height: 0.4 }];
    const tag = placePortTag({ ...request, landCentres, taken });
    expect(Math.hypot(tag.x - coin.x, tag.y - coin.y)).toBeLessThan(0.7);
  });
});
