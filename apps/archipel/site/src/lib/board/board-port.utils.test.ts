import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import {
  layOutSign,
  measureNearestBerth,
  measureSignRadius,
  readSignPicture,
  selectPortResourceKey,
  traceSign,
} from './board-port.utils';
import { MARK } from './board-proportions.utils';
import { measureRise, SEEN_DEPTH } from './board-tilt.utils';

const PRECISION = 9;
const WOOL = { kind: 'resource', resource: 'wool' } as const;
const GENERIC = { kind: 'generic' } as const;
const { generic, resource, digitHeight, faceDrop, waterDrop, widestFont, offCoast } = MARK.port;

// @FollowsBlueprint test-pure-unit
describe('the sign of a port', () => {
  it('is painted for its resource, or plain for a generic port', () => {
    expect(readSignPicture(WOOL)).toBe('sign-wool');
    expect(readSignPicture(GENERIC)).toBe('sign-generic');
  });

  it('is named by its resource, and by nothing for a generic port', () => {
    expect(selectPortResourceKey({ kind: 'resource', resource: 'ore' })).toBe('resource.ore');
    expect(selectPortResourceKey(GENERIC)).toBeNull();
  });

  it('floats clear of the coast, whatever its size', () => {
    expect(measureSignRadius(2)).toBeCloseTo(HEX_RADIUS * MARK.port.radius * 2, PRECISION);
    for (const scale of [1, 2])
      expect(measureNearestBerth(scale) - measureSignRadius(scale)).toBeCloseTo(
        HEX_RADIUS * offCoast,
        PRECISION,
      );
  });

  it('is outlined from the top of its face to the water under it', () => {
    const outline = traceSign({ sign: { x: 2, y: 3 }, scale: 2 });
    const radius = measureSignRadius(2);
    expect(outline.right - 2).toBeCloseTo(radius, PRECISION);
    expect(2 - outline.left).toBeCloseTo(radius, PRECISION);
    expect(outline.top).toBeCloseTo(
      3 + measureRise(HEX_RADIUS * 2 * faceDrop) - radius * SEEN_DEPTH,
      PRECISION,
    );
    expect(outline.bottom).toBeCloseTo(
      3 + measureRise(HEX_RADIUS * 2 * waterDrop) + radius * SEEN_DEPTH,
      PRECISION,
    );
    expect(outline.points).toHaveLength(8);
  });
});

describe('layOutSign', () => {
  const moored = { sign: { x: 3, y: 5 }, scale: 2 };
  const radius = measureSignRadius(2);
  const middle = 5 + measureRise(HEX_RADIUS * 2 * faceDrop);

  it('sets the resource above the rate, both inside the face and apart', () => {
    const { face, rate, icon } = layOutSign({ ...moored, trade: WOOL }, 0);
    expect(face.x).toBe(3);
    expect(face.y).toBeCloseTo(middle, PRECISION);
    expect(rate.font).toBeCloseTo(radius * resource.font, PRECISION);
    expect(rate.at.x).toBe(3);
    expect(rate.at.y).toBeCloseTo(middle + radius * resource.baseline, PRECISION);
    expect(icon.size).toBeCloseTo(radius * resource.icon, PRECISION);
    expect(icon.at.x + icon.size / 2).toBeCloseTo(3, PRECISION);
    expect(icon.at.y).toBeCloseTo(middle - radius * resource.iconTop, PRECISION);
    expect(icon.at.y + icon.size).toBeLessThan(rate.at.y - rate.font * digitHeight);
  });

  it('writes the rate of a generic port larger, in the middle of the face', () => {
    const { rate } = layOutSign({ ...moored, trade: GENERIC }, 0);
    expect(rate.font).toBeCloseTo(radius * generic.font, PRECISION);
    expect(rate.at.y).toBeCloseTo(middle + radius * generic.baseline, PRECISION);
  });

  it('never writes a rate smaller than the smallest text, and shrinks the resource for it', () => {
    const wanted = radius * widestFont;
    const drawn = layOutSign({ ...moored, trade: WOOL }, 0);
    const grown = layOutSign({ ...moored, trade: WOOL }, wanted);
    expect(grown.rate.font).toBe(wanted);
    expect(drawn.icon.size - grown.icon.size).toBeCloseTo(
      (wanted - drawn.rate.font) * digitHeight,
      PRECISION,
    );
    expect(grown.icon.at.y).toBe(drawn.icon.at.y);
    expect(grown.icon.at.x + grown.icon.size / 2).toBeCloseTo(3, PRECISION);
  });

  it('never writes a rate wider than the face holds, whatever the smallest text', () => {
    const { rate, icon } = layOutSign({ ...moored, trade: WOOL }, radius * 9);
    expect(rate.font).toBeCloseTo(radius * widestFont, PRECISION);
    expect(icon.size).toBeGreaterThan(0);
  });
});
