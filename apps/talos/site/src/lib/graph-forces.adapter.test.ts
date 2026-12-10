import { describe, expect, it, vi } from 'vitest';
import {
  arrangeAroundCentre,
  buildClearingForce,
  type ClearingForce,
  type DrawnNode,
  pinNeighbours,
  readLinkEnds,
} from './graph-forces.adapter';

function node(id: string, extra: Partial<DrawnNode> = {}): DrawnNode {
  return { id, title: id, type: 'personne', ...extra };
}

const ZONE = { shownIds: new Set(['shown']), radius: 100 };

describe('buildClearingForce', () => {
  it('moves nothing when run before the library hands it the nodes', () => {
    const force = buildClearingForce(() => ZONE);
    expect(() => {
      force(1);
    }).not.toThrow();
  });

  it('adds the push to each initialised node, from rest when it had no speed', () => {
    const force = buildClearingForce(() => ZONE);
    const inside = node('inside', { x: 30, y: 40, vx: 1, vy: 2 });
    const shown = node('shown', { x: 10, y: 0 });
    force.initialize([inside, shown]);
    force(1);
    expect(inside.vx).toBeCloseTo(1 + 30 * 0.5, 5);
    expect(inside.vy).toBeCloseTo(2 + 40 * 0.5, 5);
    expect(shown).toMatchObject({ vx: 0, vy: 0 });
  });

  it('weakens the push with the simulation cooling, and reads the zone at each tick', () => {
    let radius = 100;
    const force = buildClearingForce(() => ({ shownIds: new Set(), radius }));
    const inside = node('inside', { x: 50, y: 0 });
    force.initialize([inside]);
    force(0.5);
    expect(inside.vx).toBeCloseTo(50 * 0.25, 5);
    radius = 10;
    force(1);
    expect(inside.vx).toBeCloseTo(50 * 0.25, 5);
  });
});

describe('arrangeAroundCentre', () => {
  it('softens the charge, shortens the links and adds the clearing force', () => {
    const strength = vi.fn();
    const distance = vi.fn();
    const added: Record<string, unknown> = {};
    const host = {
      d3Force: (name: string, force?: ClearingForce | null) => {
        if (force !== undefined) added[name] = force;
        if (name === 'charge') return Object.assign(() => undefined, { strength });
        if (name === 'link') return Object.assign(() => undefined, { distance });
        return undefined;
      },
    };
    arrangeAroundCentre(host, () => ZONE);
    expect(strength).toHaveBeenCalledWith(-22);
    expect(distance).toHaveBeenCalledWith(26);
    expect(typeof added.clear).toBe('function');
  });

  it('skips a force the library does not expose', () => {
    const added: string[] = [];
    arrangeAroundCentre(
      {
        d3Force: (name, force) => {
          if (force !== undefined) added.push(name);
          return { strength: 1, distance: 1 };
        },
      },
      () => ZONE,
    );
    expect(added).toEqual(['clear']);
  });
});

describe('readLinkEnds', () => {
  it('reads the ends by identifier, before and after the library swaps them for nodes', () => {
    expect(readLinkEnds({ source: 'a', target: 'b', relation: 'ami_de', isClosed: true })).toEqual({
      source: 'a',
      target: 'b',
      isClosed: true,
    });
    expect(
      readLinkEnds({ source: node('a'), target: node('b'), relation: 'ami_de', isClosed: false }),
    ).toEqual({ source: 'a', target: 'b', isClosed: false });
  });
});

describe('pinNeighbours', () => {
  it('pins the centre at the origin and each placed neighbour, and frees every other node', () => {
    const centre = node('centre', { x: 40, y: 40 });
    const placed = node('alice', { fx: 3, fy: 3 });
    const freed = node('other', { x: 9, y: 9, fx: 9, fy: 9 });
    pinNeighbours([centre, placed, freed], 'centre', [{ id: 'alice', x: 20, y: -30, angle: 0 }]);
    expect(centre).toMatchObject({ x: 0, y: 0, fx: 0, fy: 0 });
    expect(placed).toMatchObject({ x: 20, y: -30, fx: 20, fy: -30 });
    expect(freed).toMatchObject({ x: 9, y: 9, fx: undefined, fy: undefined });
  });
});
