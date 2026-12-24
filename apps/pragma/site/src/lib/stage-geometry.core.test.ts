import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  interpolateSight,
  measureDistance,
  movePointTowards,
  readStageObjectHint,
  STAGE_FIELD_OF_VIEW,
  STAGE_VIEW_KEYS,
  STAGE_VIEWS,
  type StageBox,
  type StageSight,
  selectSight,
  selectViewSight,
  selectWalkedSight,
} from './stage-geometry.core';

const ORIGIN = { x: 0, y: 0, z: 0 };
const SIGHT: StageSight = { eye: { x: 0, y: 2, z: 4 }, target: ORIGIN };

function measureFilledShare({ eye, target }: StageSight, box: StageBox, aspect: number): number {
  const camera = new PerspectiveCamera(STAGE_FIELD_OF_VIEW, aspect);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  const shares = [box.min, box.max].flatMap((side) =>
    [box.min, box.max].flatMap((level) =>
      [box.min, box.max].flatMap((depth) => {
        const corner = new Vector3(side.x, level.y, depth.z).project(camera);
        return [Math.abs(corner.x), Math.abs(corner.y)];
      }),
    ),
  );
  return Math.max(...shares);
}

describe('measureDistance', () => {
  it('measures across the three axes', () => {
    expect(measureDistance({ x: 1, y: 1, z: 1 }, { x: 3, y: 4, z: 7 })).toBe(7);
  });
});

describe('movePointTowards', () => {
  it('moves by the given distance along the line', () => {
    expect(movePointTowards({ x: 1, y: 0, z: 0 }, { x: 1, y: 10, z: 0 }, 2)).toEqual({
      x: 1,
      y: 2,
      z: 0,
    });
  });
});

describe('selectViewSight', () => {
  it('offers every view once', () => {
    expect([...STAGE_VIEW_KEYS].toSorted()).toEqual(Object.keys(STAGE_VIEWS).toSorted());
  });

  it('keeps the recorded sight on a wide frame', () => {
    const { eye, target } = selectViewSight('audience', 2, []);
    expect(target).toEqual(STAGE_VIEWS.audience.target);
    expect(eye.x).toBeCloseTo(STAGE_VIEWS.audience.eye.x);
    expect(eye.y).toBeCloseTo(STAGE_VIEWS.audience.eye.y);
    expect(eye.z).toBeCloseTo(STAGE_VIEWS.audience.eye.z);
  });

  it.each(['audience', 'top'] as const)('steps back on a narrow frame for %s', (view) => {
    const { eye, target } = selectViewSight(view, 0.775, []);
    const recorded = STAGE_VIEWS[view];
    expect(measureDistance(eye, target)).toBeCloseTo(
      measureDistance(recorded.eye, recorded.target) * 2,
    );
  });

  it('keeps a close view while its subject fits', () => {
    const small = { min: STAGE_VIEWS.drums.target, max: STAGE_VIEWS.drums.target };
    const { eye, target } = selectViewSight('drums', 0.5, [small]);
    expect(target).toEqual(STAGE_VIEWS.drums.target);
    expect(measureDistance(eye, STAGE_VIEWS.drums.eye)).toBeCloseTo(0);
  });

  it.each(['guitar', 'drums', 'piano', 'console'] as const)(
    'backs off in the height of the view named %s too, wherever it looks from',
    (view) => {
      const { target } = STAGE_VIEWS[view];
      const subject = {
        min: { x: target.x - 0.2, y: target.y - 0.2, z: target.z - 3 },
        max: { x: target.x + 0.2, y: target.y + 0.2, z: target.z + 3 },
      };
      const sight = selectViewSight(view, 9, [subject]);
      expect(measureFilledShare(sight, subject, 9)).toBeCloseTo(0.95);
    },
  );

  it.each([
    ['guitar', 2],
    ['guitar', -2],
    ['console', 2],
    ['console', -2],
  ] as const)('backs off in the view named %s for a subject %s m off its aim', (view, height) => {
    const { target } = STAGE_VIEWS[view];
    const edge = { ...target, y: target.y + height };
    const sight = selectViewSight(view, 1, [{ min: edge, max: edge }]);
    expect(measureFilledShare(sight, { min: edge, max: edge }, 1)).toBeCloseTo(0.95);
  });

  it.each([
    ['taller than wide', 0.25],
    ['the shape of a phone', 0.56],
    ['square', 1],
    ['wide', 2.2],
  ])('backs off until the edge of its subject touches a frame that is %s', (_shape, aspect) => {
    const { target } = STAGE_VIEWS.bass;
    const subject = {
      min: { x: target.x - 1.5, y: target.y - 1, z: target.z - 0.5 },
      max: { x: target.x + 0.5, y: target.y + 1, z: target.z + 0.5 },
    };
    const sight = selectViewSight('bass', aspect, [subject]);
    expect(measureFilledShare(sight, subject, aspect)).toBeCloseTo(0.95);
  });
});

describe('interpolateSight', () => {
  const towards: StageSight = { eye: { x: 8, y: 2, z: 4 }, target: { x: 0, y: 4, z: 0 } };

  it('starts, crosses the middle and lands', () => {
    expect(interpolateSight(SIGHT, towards, 0)).toEqual(SIGHT);
    const middle = interpolateSight(SIGHT, towards, 0.5);
    expect(middle.eye.x).toBeCloseTo(4);
    expect(middle.target.y).toBeCloseTo(2);
    expect(interpolateSight(SIGHT, towards, 1)).toEqual(towards);
  });

  it('leaves slowly', () => {
    expect(interpolateSight(SIGHT, towards, 0.1).eye.x).toBeLessThan(0.8);
  });
});

describe('readStageObjectHint', () => {
  it('fills what the scene file leaves out', () => {
    expect(readStageObjectHint({})).toEqual({
      approach: { x: 0.45, y: 0.38, z: 1 },
      reach: 1.5,
      anchor: null,
    });
  });

  it('keeps what the scene file says', () => {
    const hint = { approach: { x: 1, y: 2, z: 3 }, reach: 3, anchor: ORIGIN };
    expect(readStageObjectHint(hint)).toEqual(hint);
  });
});

describe('selectSight', () => {
  const hint = { approach: { x: 0, y: 0, z: 5 }, reach: 2, anchor: null };
  const centre = { x: 2, y: 1, z: 1 };

  it('stands in front of an object, at its reach', () => {
    expect(selectSight({ centre, size: 1.5 }, hint, 2, false)).toEqual({
      eye: { x: 2, y: 1, z: 4 },
      target: centre,
    });
  });

  it('keeps a small object at arm length', () => {
    expect(selectSight({ centre, size: 0.1 }, hint, 1, false).eye.z).toBeCloseTo(1.8);
  });

  it('steps back when the frame is taller than wide', () => {
    expect(selectSight({ centre, size: 1.5 }, hint, 0.5, false).eye.z).toBeCloseTo(7);
  });

  it('looks at a short cable from above', () => {
    expect(selectSight({ centre, size: 1 }, hint, 1, true)).toEqual({
      eye: { x: 1, y: 4, z: 4 },
      target: centre,
    });
  });

  it('rises and steps back with a long cable', () => {
    const { eye } = selectSight({ centre, size: 10 }, hint, 1, true);
    expect(eye.y).toBeCloseTo(11);
    expect(eye.z).toBeCloseTo(9);
  });
});

describe('selectWalkedSight', () => {
  const walk = { isFast: false, seconds: 0.5 };

  it.each([
    ['ArrowUp', 0, 3.1],
    ['ArrowDown', 0, 4.9],
    ['ArrowLeft', -0.9, 4],
    ['ArrowRight', 0.9, 4],
  ] as const)('walks with %s, at eye height', (key, eyeX, eyeZ) => {
    const { eye, target } = selectWalkedSight(SIGHT, { ...walk, keys: [key] });
    expect(eye.x).toBeCloseTo(eyeX);
    expect(eye.y).toBe(2);
    expect(eye.z).toBeCloseTo(eyeZ);
    expect(target.x).toBeCloseTo(eyeX);
    expect(target.y).toBe(0);
    expect(target.z).toBeCloseTo(eyeZ - 4);
  });

  it('walks relative to where the eye looks', () => {
    const facingRight: StageSight = { eye: ORIGIN, target: { x: 2, y: 0, z: 0 } };
    const ahead = selectWalkedSight(facingRight, { ...walk, keys: ['ArrowUp'] });
    expect(ahead.eye.x).toBeCloseTo(0.9);
    expect(ahead.eye.z).toBeCloseTo(0);
    const aside = selectWalkedSight(facingRight, { ...walk, keys: ['ArrowRight'] });
    expect(aside.eye.x).toBeCloseTo(0);
    expect(aside.eye.z).toBeCloseTo(0.9);
  });

  it('keeps its line away from the middle of the room', () => {
    const aside: StageSight = { eye: { x: 1, y: 2, z: 4 }, target: { x: 1, y: 0, z: 0 } };
    const { eye, target } = selectWalkedSight(aside, { ...walk, keys: ['ArrowUp'] });
    expect([eye.x, target.x]).toEqual([1, 1]);
    expect(eye.z).toBeCloseTo(3.1);
  });

  it('comes back without a jump from a view taken outside the room', () => {
    const outside: StageSight = { eye: { x: 7, y: 2, z: 20 }, target: { x: 7, y: 0, z: 0 } };
    expect(selectWalkedSight(outside, { ...walk, keys: ['ArrowUp'] }).eye.z).toBeCloseTo(19.1);
    expect(selectWalkedSight(outside, { ...walk, keys: ['ArrowDown'] }).eye.z).toBe(20);
    expect(selectWalkedSight(outside, { ...walk, keys: ['ArrowRight'] }).eye.x).toBe(7);
    const behind: StageSight = { eye: { x: -7, y: 2, z: -4 }, target: { x: -7, y: 0, z: -9 } };
    expect(selectWalkedSight(behind, { ...walk, keys: ['ArrowUp'] }).eye.z).toBe(-4);
    expect(selectWalkedSight(behind, { ...walk, keys: ['ArrowLeft'] }).eye.x).toBe(-7);
  });

  it('walks back to where the audience stands, however narrow the stage', () => {
    const start = selectViewSight('audience', 0.8, []);
    const inside = selectWalkedSight(start, { ...walk, seconds: 2, keys: ['ArrowUp'] });
    const back = selectWalkedSight(inside, { ...walk, seconds: 2, keys: ['ArrowDown'] });
    expect(back.eye.z).toBeCloseTo(start.eye.z);
  });

  it('runs when asked to', () => {
    const run = { keys: ['ArrowUp'], isFast: true, seconds: 0.5 } as const;
    expect(selectWalkedSight(SIGHT, run).eye.z).toBeCloseTo(2);
  });

  it('goes no faster on a diagonal', () => {
    const { eye } = selectWalkedSight(SIGHT, { ...walk, keys: ['ArrowUp', 'ArrowRight'] });
    expect(Math.hypot(eye.x, eye.z - 4)).toBeCloseTo(0.9);
  });

  it('stands still when the keys cancel out', () => {
    expect(selectWalkedSight(SIGHT, { ...walk, keys: ['ArrowUp', 'ArrowDown'] })).toBe(SIGHT);
  });

  it('walks away from the audience when looking straight down', () => {
    const down: StageSight = { eye: { x: 0, y: 9, z: 0 }, target: ORIGIN };
    const { eye } = selectWalkedSight(down, { ...walk, keys: ['ArrowUp'] });
    expect(eye.x).toBeCloseTo(0);
    expect(eye.z).toBeCloseTo(-0.9);
  });

  it.each([
    ['ArrowUp', 0, -1.6],
    ['ArrowDown', 0, 16],
    ['ArrowLeft', -5, 4],
    ['ArrowRight', 5, 4],
  ] as const)('stops at the edge of the room with %s', (key, eyeX, eyeZ) => {
    const { eye } = selectWalkedSight(SIGHT, { keys: [key], isFast: true, seconds: 60 });
    expect(eye.x).toBeCloseTo(eyeX);
    expect(eye.z).toBeCloseTo(eyeZ);
  });
});
