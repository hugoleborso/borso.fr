import type { Point } from './board-geometry.core';
import {
  measureClash,
  measureOverrun,
  measureRoom,
  measureSpill,
  type Shape,
  type Side,
} from './board-shape.utils';

const FORBIDDEN_WEIGHT = 100;
const CROWDED_WEIGHT = 10;
const RIM_WEIGHT = 0.01;
const ROUNDING = 1e-9;

export interface Surroundings {
  readonly frame: Shape;
  readonly shores: readonly Shape[];
  readonly forbidden: readonly Shape[];
  readonly taken: readonly Shape[];
  readonly avoided: readonly Shape[];
  readonly pieces: readonly Shape[];
}

export interface StandOutline {
  readonly tag: Shape;
  readonly coin: Shape;
  readonly wakes: readonly Shape[];
}

export interface HullRoom {
  readonly frame: readonly Side[];
  readonly shores: readonly (readonly Side[])[];
}

function sumOver<TItem>(items: readonly TItem[], measure: (item: TItem) => number): number {
  let total = 0;
  for (const item of items) total += measure(item);
  return total;
}

// @FollowsBlueprint utils-geometry
export function measureStrain(
  { tag, coin, wakes }: StandOutline,
  { frame, shores, forbidden, taken, avoided, pieces }: Surroundings,
): number {
  const clash = (shape: Shape) => measureClash(tag, shape) + measureClash(coin, shape);
  const spill = (shore: Shape) => measureSpill(tag, shore) + measureSpill(coin, shore);
  return (
    spill(frame) * FORBIDDEN_WEIGHT +
    sumOver(shores, spill) +
    sumOver(forbidden, clash) * FORBIDDEN_WEIGHT +
    sumOver(taken, clash) * CROWDED_WEIGHT +
    sumOver(avoided, clash) +
    sumOver(pieces, (figure) => measureClash(tag, figure)) * CROWDED_WEIGHT +
    sumOver(wakes, (wake) => measureClash(tag, wake)) +
    sumOver(pieces, (figure) => measureClash(coin, figure)) * RIM_WEIGHT
  );
}

export function measureCoinStrain(coin: Shape, around: Surroundings): number {
  const clash = (shape: Shape) => measureClash(coin, shape);
  return (
    measureSpill(coin, around.frame) * FORBIDDEN_WEIGHT +
    sumOver(around.shores, (shore) => measureSpill(coin, shore)) +
    sumOver(around.forbidden, clash) * FORBIDDEN_WEIGHT +
    sumOver(around.taken, clash) * CROWDED_WEIGHT +
    sumOver(around.avoided, clash) +
    sumOver(around.pieces, clash) * RIM_WEIGHT
  );
}

export function measureHullRoom(shapeAtOrigin: Shape, { frame, shores }: Surroundings): HullRoom {
  return {
    frame: measureRoom(shapeAtOrigin, frame),
    shores: shores.map((shore) => measureRoom(shapeAtOrigin, shore)),
  };
}

export function readLeastSpill(centre: Point, room: HullRoom): number {
  const spill =
    measureOverrun(centre, room.frame) * FORBIDDEN_WEIGHT +
    sumOver(room.shores, (shore) => measureOverrun(centre, shore));
  return Math.max(0, spill - ROUNDING);
}
