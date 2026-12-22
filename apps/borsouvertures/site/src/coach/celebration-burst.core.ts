import type { BurstKind } from './celebration.core';

export type BurstTint = 'first' | 'second' | 'third';

export interface BurstPiece {
  id: string;
  tint: BurstTint;
  offsetXPixels: number;
  offsetYPixels: number;
  dropPixels: number;
  turnDegrees: number;
  delayMilliseconds: number;
}

interface BurstShape {
  pieces: number;
  arcDegrees: number;
  startDegrees: number;
  nearPixels: number;
  farPixels: number;
  dropPixels: number;
  delayStepMilliseconds: number;
}

const SHAPE_BY_KIND = {
  none: {
    pieces: 0,
    arcDegrees: 0,
    startDegrees: 0,
    nearPixels: 0,
    farPixels: 0,
    dropPixels: 0,
    delayStepMilliseconds: 0,
  },
  sparks: {
    pieces: 16,
    arcDegrees: 360,
    startDegrees: 0,
    nearPixels: 84,
    farPixels: 116,
    dropPixels: 0,
    delayStepMilliseconds: 0,
  },
  confetti: {
    pieces: 30,
    arcDegrees: 150,
    startDegrees: 195,
    nearPixels: 96,
    farPixels: 150,
    dropPixels: 220,
    delayStepMilliseconds: 14,
  },
} as const satisfies Record<BurstKind, BurstShape>;

const TINTS = 3;
const REACHES = 2;
const TURN_STEP_DEGREES = 137;
const FULL_TURN_DEGREES = 360;
const HALF_TURN_DEGREES = 180;

function selectTint(index: number): BurstTint {
  if (index % TINTS === 0) return 'first';
  return index % TINTS === 1 ? 'second' : 'third';
}

// @FollowsBlueprint core-projection
export function listBurstPieces(kind: BurstKind): BurstPiece[] {
  const shape: BurstShape = SHAPE_BY_KIND[kind];
  return Array.from({ length: shape.pieces }, (_unused, index) => {
    const degrees = shape.startDegrees + (shape.arcDegrees * index) / shape.pieces;
    const radians = (degrees * Math.PI) / HALF_TURN_DEGREES;
    const reach = index % REACHES === 0 ? shape.nearPixels : shape.farPixels;
    return {
      id: `${kind}-${index}`,
      tint: selectTint(index),
      offsetXPixels: Math.round(Math.cos(radians) * reach),
      offsetYPixels: Math.round(Math.sin(radians) * reach),
      dropPixels: shape.dropPixels,
      turnDegrees: (index * TURN_STEP_DEGREES) % FULL_TURN_DEGREES,
      delayMilliseconds: index * shape.delayStepMilliseconds,
    };
  });
}
