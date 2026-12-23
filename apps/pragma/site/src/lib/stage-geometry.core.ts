import type { StageObject } from '@domain/stage-plot.core';
import { z } from 'zod';

const stagePointSchema = z.object({ x: z.number(), y: z.number(), z: z.number() });

export type StagePoint = z.infer<typeof stagePointSchema>;

export interface StageSight {
  readonly eye: StagePoint;
  readonly target: StagePoint;
}

export type StageAim = (aspect: number) => StageSight;

export const STAGE_VIEWS = {
  audience: { eye: { x: 0.1, y: 2.2, z: 6.2 }, target: { x: 0.2, y: 0.62, z: -0.1 } },
  top: { eye: { x: 0.2, y: 9, z: 0.3 }, target: { x: 0.2, y: 0, z: 0.05 } },
  guitar: { eye: { x: -3.4, y: 1.9, z: 3.2 }, target: { x: -1.95, y: 0.6, z: 0.1 } },
  drums: { eye: { x: -1, y: 2.15, z: 1.75 }, target: { x: -0.42, y: 0.65, z: -0.75 } },
  piano: { eye: { x: 3.3, y: 2.1, z: 1.6 }, target: { x: 1.75, y: 1, z: -0.4 } },
  bass: { eye: { x: 1.9, y: 1.9, z: 3.3 }, target: { x: 1.6, y: 0.7, z: 0.7 } },
  console: { eye: { x: 2.3, y: 2.1, z: 1.2 }, target: { x: 3.4, y: 0.6, z: -0.75 } },
} as const satisfies Readonly<Record<string, StageSight>>;

export type StageViewKey = keyof typeof STAGE_VIEWS;

export const STAGE_VIEW_KEYS = [
  'audience',
  'top',
  'guitar',
  'drums',
  'piano',
  'bass',
  'console',
] as const satisfies readonly StageViewKey[];

export const VIEW_SUBJECTS: Readonly<Record<StageViewKey, readonly StageObject[]>> = {
  audience: [],
  top: [],
  guitar: ['guitar', 'guitar-stand', 'guitar-amp'],
  drums: ['kick-drum', 'snare-drum', 'toms', 'cymbals', 'drum-stool'],
  piano: ['keyboard', 'keyboard-stand'],
  bass: ['bass', 'bass-stand'],
  console: ['console'],
};

export interface StageBox {
  readonly min: StagePoint;
  readonly max: StagePoint;
}

export const STAGE_FIELD_OF_VIEW = 42;

const WHOLE_STAGE_VIEWS: ReadonlySet<StageViewKey> = new Set(['audience', 'top']);
const WHOLE_STAGE_ASPECT = 1.55;

function addPoints(left: StagePoint, right: StagePoint): StagePoint {
  return { x: left.x + right.x, y: left.y + right.y, z: left.z + right.z };
}

function subtractPoints(left: StagePoint, right: StagePoint): StagePoint {
  return { x: left.x - right.x, y: left.y - right.y, z: left.z - right.z };
}

function scalePoint(point: StagePoint, factor: number): StagePoint {
  return { x: point.x * factor, y: point.y * factor, z: point.z * factor };
}

export function measureDistance(left: StagePoint, right: StagePoint): number {
  const gap = subtractPoints(left, right);
  return Math.hypot(gap.x, gap.y, gap.z);
}

export function movePointTowards(
  from: StagePoint,
  towards: StagePoint,
  distance: number,
): StagePoint {
  const gap = subtractPoints(towards, from);
  const length = Math.hypot(gap.x, gap.y, gap.z);
  return addPoints(from, scalePoint(gap, distance / length));
}

function multiplyPoints(left: StagePoint, right: StagePoint): number {
  return left.x * right.x + left.y * right.y + left.z * right.z;
}

function listCorners({ min, max }: StageBox): readonly StagePoint[] {
  return [min, max].flatMap((side) =>
    [min, max].flatMap((level) =>
      [min, max].map((depth) => ({ x: side.x, y: level.y, z: depth.z })),
    ),
  );
}

const FILLED_SHARE = 0.95;
const FULL_CIRCLE_DEGREES = 360;
const HALF_FIELD_OF_VIEW = (STAGE_FIELD_OF_VIEW * Math.PI) / FULL_CIRCLE_DEGREES;
const ORIGIN: StagePoint = { x: 0, y: 0, z: 0 };

function listNeededRetreats(
  { eye, target }: StageSight,
  subject: readonly StageBox[],
  aspect: number,
): readonly number[] {
  const distance = measureDistance(eye, target);
  const back = movePointTowards(ORIGIN, subtractPoints(eye, target), 1);
  const right = movePointTowards(ORIGIN, { x: back.z, y: 0, z: -back.x }, 1);
  const upwards = {
    x: back.y * right.z,
    y: back.z * right.x - back.x * right.z,
    z: -back.y * right.x,
  };
  const visibleUp = Math.tan(HALF_FIELD_OF_VIEW) * FILLED_SHARE;
  return subject.flatMap(listCorners).map((corner) => {
    const reach = subtractPoints(corner, target);
    const depthForWidth = Math.abs(multiplyPoints(reach, right)) / (visibleUp * aspect);
    const depthForHeight = Math.abs(multiplyPoints(reach, upwards)) / visibleUp;
    return (Math.max(depthForWidth, depthForHeight) + multiplyPoints(reach, back)) / distance;
  });
}

export function selectViewSight(
  view: StageViewKey,
  aspect: number,
  subject: readonly StageBox[],
): StageSight {
  const sight = STAGE_VIEWS[view];
  const stageRetreat = WHOLE_STAGE_VIEWS.has(view) ? WHOLE_STAGE_ASPECT / aspect : 1;
  const retreat = Math.max(1, stageRetreat, ...listNeededRetreats(sight, subject, aspect));
  const offset = scalePoint(subtractPoints(sight.eye, sight.target), retreat);
  return { eye: addPoints(sight.target, offset), target: sight.target };
}

const HALF = 0.5;

export function interpolateSight(
  from: StageSight,
  towards: StageSight,
  progress: number,
): StageSight {
  const eased = HALF - Math.cos(Math.PI * progress) * HALF;
  const mix = (start: StagePoint, end: StagePoint): StagePoint =>
    addPoints(start, scalePoint(subtractPoints(end, start), eased));
  return { eye: mix(from.eye, towards.eye), target: mix(from.target, towards.target) };
}

const DEFAULT_REACH = 1.5;
const DEFAULT_APPROACH: StagePoint = { x: 0.45, y: 0.38, z: 1 };
const CLOSEST_APPROACH = 0.8;

const stageObjectHintSchema = z.object({
  approach: stagePointSchema.default(DEFAULT_APPROACH),
  reach: z.number().default(DEFAULT_REACH),
  anchor: stagePointSchema.nullable().default(null),
});

export type StageObjectHint = z.infer<typeof stageObjectHintSchema>;

export function readStageObjectHint(userData: unknown): StageObjectHint {
  return stageObjectHintSchema.parse(userData);
}

export interface StageBounds {
  readonly centre: StagePoint;
  readonly size: number;
}

function selectObjectSight(bounds: StageBounds, hint: StageObjectHint, aspect: number): StageSight {
  const distance = Math.max(CLOSEST_APPROACH, bounds.size * hint.reach) * Math.max(1, 1 / aspect);
  const direction = addPoints(bounds.centre, hint.approach);
  return { eye: movePointTowards(bounds.centre, direction, distance), target: bounds.centre };
}

const CABLE_SIGHT = {
  sideShare: 0.5,
  lowestEye: 4,
  heightPerMetre: 1.1,
  closestDepth: 3,
  depthPerMetre: 0.8,
} as const;

function selectCableSight({ centre, size }: StageBounds): StageSight {
  return {
    eye: {
      x: centre.x * CABLE_SIGHT.sideShare,
      y: Math.max(CABLE_SIGHT.lowestEye, size * CABLE_SIGHT.heightPerMetre),
      z: centre.z + Math.max(CABLE_SIGHT.closestDepth, size * CABLE_SIGHT.depthPerMetre),
    },
    target: centre,
  };
}

export function selectSight(
  bounds: StageBounds,
  hint: StageObjectHint,
  aspect: number,
  isCable: boolean,
): StageSight {
  return isCable ? selectCableSight(bounds) : selectObjectSight(bounds, hint, aspect);
}

const WALK_STEPS = {
  ArrowUp: { forward: 1, side: 0 },
  ArrowDown: { forward: -1, side: 0 },
  ArrowLeft: { forward: 0, side: -1 },
  ArrowRight: { forward: 0, side: 1 },
} as const satisfies Readonly<Record<string, { readonly forward: number; readonly side: number }>>;

export type WalkKey = keyof typeof WALK_STEPS;

const WALK_METRES_PER_SECOND = { slow: 1.8, fast: 4 } as const;
const WALK_AREA = { left: -5, right: 5, back: -1.6, front: 16 } as const;

function measureStep(from: number, towards: number, lowest: number, highest: number): number {
  const kept = Math.max(Math.min(lowest, from), Math.min(Math.max(highest, from), towards));
  return kept - from;
}

function selectForward({ eye, target }: StageSight): { readonly x: number; readonly z: number } {
  const ahead = { x: target.x - eye.x, z: target.z - eye.z };
  const length = Math.hypot(ahead.x, ahead.z);
  return length === 0 ? { x: 0, z: -1 } : { x: ahead.x / length, z: ahead.z / length };
}

export interface StageWalk {
  readonly keys: readonly WalkKey[];
  readonly isFast: boolean;
  readonly seconds: number;
}

export function selectWalkedSight(sight: StageSight, walk: StageWalk): StageSight {
  const steps = walk.keys.map((key) => WALK_STEPS[key]);
  const forward = steps.reduce((sum, step) => sum + step.forward, 0);
  const side = steps.reduce((sum, step) => sum + step.side, 0);
  const pace = Math.hypot(forward, side);
  if (pace === 0) return sight;
  const speed = WALK_METRES_PER_SECOND[walk.isFast ? 'fast' : 'slow'];
  const metres = (walk.seconds * speed) / pace;
  const ahead = selectForward(sight);
  const walkedX = sight.eye.x + (ahead.x * forward - ahead.z * side) * metres;
  const walkedZ = sight.eye.z + (ahead.z * forward + ahead.x * side) * metres;
  const moved = {
    x: measureStep(sight.eye.x, walkedX, WALK_AREA.left, WALK_AREA.right),
    y: 0,
    z: measureStep(sight.eye.z, walkedZ, WALK_AREA.back, WALK_AREA.front),
  };
  return { eye: addPoints(sight.eye, moved), target: addPoints(sight.target, moved) };
}
