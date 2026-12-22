import type { CoachCharacterId } from './coach-character.core';
import type { CoachMood } from './coach-wording.core';

interface CoachArms {
  left: string;
  right: string;
}

export interface CoachFaceShape {
  leftEye: number;
  rightEye: number;
  eyeLevel: number;
  eyeWidth: number;
  eyeHeight: number;
  mouthX: number;
  mouthLevel: number;
  mouthRadius: number;
  mouthPart: number;
  strokeWidth: number;
}

export type CoachStickHold = 'leaning' | 'upright-left' | 'upright-right';

export interface CoachStickPose {
  offsetX: number;
  offsetY: number;
  turnDegrees: number;
}

// @FollowsBlueprint satisfies-over-assertion
export const COACH_ARMS = {
  fighter: {
    calm: { left: '50,84 22,92 26,62', right: '70,84 98,92 94,62' },
    happy: { left: '50,84 24,78 12,50', right: '70,84 96,78 108,50' },
    'fired-up': { left: '50,84 22,96 20,68', right: '70,84 96,72 108,34' },
    worried: { left: '50,84 20,94 28,66', right: '70,84 100,94 92,66' },
    proud: { left: '50,84 18,94 38,110', right: '70,84 102,94 82,110' },
    sleepy: { left: '50,84 32,100 28,114', right: '70,84 88,100 92,114' },
  },
  crown: {
    calm: { left: '50,86 24,98 14,74', right: '70,86 94,104 106,122' },
    happy: { left: '50,86 24,80 10,54', right: '70,86 96,80 110,54' },
    'fired-up': { left: '50,86 18,94 38,110', right: '70,86 98,76 110,42' },
    worried: { left: '50,86 20,96 26,68', right: '70,86 100,96 94,68' },
    proud: { left: '50,86 18,94 38,110', right: '70,86 102,94 82,110' },
    sleepy: { left: '50,86 30,102 22,116', right: '70,86 90,102 98,116' },
  },
  flame: {
    calm: { left: '50,88 30,98 34,112', right: '70,88 90,98 104,88' },
    happy: { left: '50,88 28,82 16,58', right: '70,88 92,90 106,74' },
    'fired-up': { left: '50,88 22,96 22,70', right: '70,88 94,84 110,66' },
    worried: { left: '50,88 22,96 28,70', right: '70,88 88,102 102,98' },
    proud: { left: '50,88 22,96 40,110', right: '70,88 90,98 104,88' },
    sleepy: { left: '50,88 34,102 30,114', right: '70,88 86,104 98,108' },
  },
  grenadine: {
    calm: { left: '48,86 22,90 32,110', right: '72,86 100,88 108,64' },
    happy: { left: '48,86 24,80 12,54', right: '72,86 96,80 108,54' },
    'fired-up': { left: '48,86 20,96 18,68', right: '72,86 98,74 110,38' },
    worried: { left: '48,86 20,96 26,68', right: '72,86 100,96 94,68' },
    proud: { left: '48,86 18,92 36,110', right: '72,86 102,92 84,110' },
    sleepy: { left: '48,86 30,102 24,114', right: '72,86 90,102 96,114' },
  },
} as const satisfies Record<CoachCharacterId, Record<CoachMood, CoachArms>>;

export const COACH_FACES = {
  fighter: {
    leftEye: 49,
    rightEye: 71,
    eyeLevel: 44,
    eyeWidth: 4.6,
    eyeHeight: 6.4,
    mouthX: 62,
    mouthLevel: 52,
    mouthRadius: 7,
    mouthPart: 0.3,
    strokeWidth: 3.4,
  },
  crown: {
    leftEye: 50,
    rightEye: 73,
    eyeLevel: 42,
    eyeWidth: 5,
    eyeHeight: 7,
    mouthX: 61.5,
    mouthLevel: 51,
    mouthRadius: 8,
    mouthPart: 0.38,
    strokeWidth: 3.6,
  },
  flame: {
    leftEye: 51,
    rightEye: 69,
    eyeLevel: 46,
    eyeWidth: 4,
    eyeHeight: 5.6,
    mouthX: 60,
    mouthLevel: 52,
    mouthRadius: 6.5,
    mouthPart: 0.36,
    strokeWidth: 3.2,
  },
  grenadine: {
    leftEye: 49,
    rightEye: 72,
    eyeLevel: 36,
    eyeWidth: 4.8,
    eyeHeight: 6.6,
    mouthX: 60.5,
    mouthLevel: 43,
    mouthRadius: 7,
    mouthPart: 0.38,
    strokeWidth: 3.4,
  },
} as const satisfies Record<CoachCharacterId, CoachFaceShape>;

export const HEAD_TURN_BY_MOOD = {
  calm: 'rotate(0 60 70)',
  happy: 'rotate(5 60 70)',
  'fired-up': 'rotate(-6 60 70)',
  worried: 'rotate(4 60 70)',
  proud: 'rotate(-5 60 70)',
  sleepy: 'rotate(13 60 70)',
} as const satisfies Record<CoachMood, string>;

export const STICK_BY_MOOD = {
  calm: { offsetX: 0, offsetY: 0, turnDegrees: 0 },
  happy: { offsetX: 2, offsetY: -14, turnDegrees: 6 },
  'fired-up': { offsetX: 6, offsetY: -22, turnDegrees: 14 },
  worried: { offsetX: -2, offsetY: 10, turnDegrees: 4 },
  proud: { offsetX: 0, offsetY: 0, turnDegrees: 0 },
  sleepy: { offsetX: -6, offsetY: 20, turnDegrees: 32 },
} as const satisfies Record<CoachMood, CoachStickPose>;

const HALF_TURN_DEGREES = 180;
const RADII_AROUND = Math.PI + Math.PI;

export type ArcSide = 'top' | 'bottom';

const MIDDLE_DEGREES = { top: 270, bottom: 90 } as const satisfies Record<ArcSide, number>;

export function describeArc(
  radius: number,
  part: number,
  side: ArcSide,
): { dashArray: string; turnDegrees: number } {
  const circumference = RADII_AROUND * radius;
  return {
    dashArray: `${circumference * part} ${circumference}`,
    turnDegrees: MIDDLE_DEGREES[side] - part * HALF_TURN_DEGREES,
  };
}

const FULL_PERCENT = 100;
const EMPTY_GLASS_DROP = 48;

export function selectJuiceDrop(goalPercent: number): number {
  return Math.round(EMPTY_GLASS_DROP * (1 - Math.min(FULL_PERCENT, goalPercent) / FULL_PERCENT));
}
