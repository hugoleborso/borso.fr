import { describe, expect, it } from 'vitest';
import {
  computeClearingPush,
  isConfigurableChargeForce,
  isConfigurableLinkForce,
  readEndId,
  selectPinnedPosition,
} from './graph-forces.core';

const ZONE = { shownIds: new Set(['shown']), radius: 100 };

// @FollowsBlueprint test-pure-unit
describe('computeClearingPush', () => {
  it('pushes a background point inside the zone outwards, harder the hotter the simulation', () => {
    expect(computeClearingPush({ id: 'a', x: 30, y: 40 }, ZONE, 1)).toEqual({ vx: 15, vy: 20 });
    expect(computeClearingPush({ id: 'a', x: 50, y: 0 }, ZONE, 0.5)).toEqual({ vx: 12.5, vy: 0 });
  });

  it('leaves a shown, an unplaced, a far or a centred point alone', () => {
    const still = { vx: 0, vy: 0 };
    expect(computeClearingPush({ id: 'shown', x: 1, y: 1 }, ZONE, 1)).toEqual(still);
    expect(computeClearingPush({ id: 'a' }, ZONE, 1)).toEqual(still);
    expect(computeClearingPush({ id: 'a', x: 3 }, ZONE, 1)).toEqual(still);
    expect(computeClearingPush({ id: 'a', y: 3 }, ZONE, 1)).toEqual(still);
    expect(computeClearingPush({ id: 'a', x: 0, y: 100 }, ZONE, 1)).toEqual(still);
    expect(computeClearingPush({ id: 'a', x: 0, y: 150 }, ZONE, 1)).toEqual(still);
    expect(computeClearingPush({ id: 'a', x: 0, y: 0 }, ZONE, 1)).toEqual(still);
  });
});

describe('the force guards', () => {
  it('recognises the link and charge forces by their setters', () => {
    const linkForce = Object.assign(() => undefined, { distance: () => undefined });
    const chargeForce = Object.assign(() => undefined, { strength: () => undefined });
    expect(isConfigurableLinkForce(linkForce)).toBe(true);
    expect(isConfigurableLinkForce(chargeForce)).toBe(false);
    expect(isConfigurableLinkForce(Object.assign(() => undefined, { distance: 1 }))).toBe(false);
    expect(isConfigurableLinkForce({ distance: () => undefined })).toBe(false);
    expect(isConfigurableChargeForce(chargeForce)).toBe(true);
    expect(isConfigurableChargeForce(linkForce)).toBe(false);
    expect(isConfigurableChargeForce(Object.assign(() => undefined, { strength: 1 }))).toBe(false);
    expect(isConfigurableChargeForce({ strength: () => undefined })).toBe(false);
  });
});

describe('readEndId', () => {
  it('reads an end by identifier, before and after the library swaps it for a node', () => {
    expect(readEndId('alice')).toBe('alice');
    expect(readEndId({ id: 'alice' })).toBe('alice');
  });
});

describe('selectPinnedPosition', () => {
  const places = new Map([['alice', { x: 20, y: -30 }]]);

  it('pins the centre at the origin and a placed neighbour at its place', () => {
    expect(selectPinnedPosition({ id: 'moi', x: 5, y: 5 }, 'moi', places)).toEqual({
      fx: 0,
      fy: 0,
      x: 0,
      y: 0,
    });
    expect(selectPinnedPosition({ id: 'alice' }, 'moi', places)).toEqual({
      fx: 20,
      fy: -30,
      x: 20,
      y: -30,
    });
  });

  it('frees every other node where it stands', () => {
    expect(selectPinnedPosition({ id: 'bruno', x: 9, y: 8 }, null, places)).toEqual({
      fx: undefined,
      fy: undefined,
      x: 9,
      y: 8,
    });
  });
});
