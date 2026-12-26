import { describe, expect, it } from 'vitest';
import { HEX_RADIUS } from './board-geometry.core';
import { layOutSail, readPortSign, selectPortResourceKey } from './board-port.utils';
import { MARK } from './board-proportions.utils';

const PRECISION = 9;
const WOOL = { kind: 'resource', resource: 'wool' } as const;
const GENERIC = { kind: 'generic' } as const;
const { sail, font, genericFont, signGap, digitHeight } = MARK.port;

// @FollowsBlueprint test-pure-unit
describe('readPortSign', () => {
  it('signs a resource port with its glyph on its tile colour', () => {
    expect(readPortSign(WOOL)).toEqual({
      glyph: 'resource.wool',
      paint: 'var(--color-tile-wool)',
      ink: 'color-mix(in srgb, var(--color-tile-wool-side), black 50%)',
    });
  });

  it('leaves the sail of a generic port to its rate alone', () => {
    expect(readPortSign(GENERIC)).toBeNull();
  });
});

describe('selectPortResourceKey', () => {
  it('names the resource of a port, and nothing for a generic one', () => {
    expect(selectPortResourceKey({ kind: 'resource', resource: 'ore' })).toBe('resource.ore');
    expect(selectPortResourceKey(GENERIC)).toBeNull();
  });
});

describe('layOutSail', () => {
  const unit = HEX_RADIUS * 2;
  const ship = { x: 3, y: 5 };
  const top = ship.y + unit * (sail.drop - sail.height / 2);
  const bottom = ship.y + unit * (sail.drop + sail.height / 2);
  const middle = ship.x + unit * sail.shift;

  it('sets the resource above the rate, both inside the sail and apart', () => {
    const { rate, sign } = layOutSail({ ship, scale: 2, trade: WOOL }, 0);
    expect(rate.font).toBeCloseTo(unit * font, PRECISION);
    expect(rate.at.x).toBeCloseTo(middle, PRECISION);
    expect(sign.centre.x).toBeCloseTo(middle, PRECISION);
    expect(sign.width).toBeCloseTo(unit * (sail.width - signGap * 2), PRECISION);
    const line = rate.font * digitHeight;
    const gap = unit * signGap;
    expect(sign.centre.y - sign.height / 2).toBeCloseTo(top + gap, PRECISION);
    expect(rate.at.y + line / 2).toBeCloseTo(bottom - gap, PRECISION);
    expect(rate.at.y - line / 2).toBeCloseTo(sign.centre.y + sign.height / 2 + gap, PRECISION);
  });

  it('sets the rate of a generic port larger, in the middle of the sail', () => {
    const { rate } = layOutSail({ ship, scale: 2, trade: GENERIC }, 0);
    expect(rate.font).toBeCloseTo(unit * genericFont, PRECISION);
    expect(rate.at.x).toBeCloseTo(middle, PRECISION);
    expect(rate.at.y).toBeCloseTo((top + bottom) / 2, PRECISION);
  });

  it('never writes a rate smaller than the smallest text, and shrinks the sign for it', () => {
    const wanted = unit * MARK.port.widestFont;
    const drawn = layOutSail({ ship, scale: 2, trade: WOOL }, 0);
    const grown = layOutSail({ ship, scale: 2, trade: WOOL }, wanted);
    expect(grown.rate.font).toBe(wanted);
    expect(grown.sign.height).toBeLessThan(drawn.sign.height);
    expect(grown.sign.height).toBeGreaterThan(0);
  });

  it('never writes a rate wider than the sail holds, whatever the smallest text', () => {
    const { rate } = layOutSail({ ship, scale: 2, trade: WOOL }, unit * 10);
    expect(rate.font).toBeCloseTo(unit * MARK.port.widestFont, PRECISION);
  });
});
