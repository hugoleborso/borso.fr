import { measureClash, measureSpill, type Shape } from './board-shape.utils';

export const FORBIDDEN_WEIGHT = { eased: 100, strict: 1000 } as const;
const CROWDED_WEIGHT = 40;
const CROSSED_PIER_WEIGHT = 10;
const CORNER_WEIGHT = 2;
const SAIL_OVER_LAND_WEIGHT = 0.6;

export interface Surroundings {
  readonly frame: Shape;
  readonly shores: readonly Shape[];
  readonly forbidden: readonly Shape[];
  readonly forbiddenWeight: number;
  readonly taken: readonly Shape[];
  readonly takenPiers: readonly Shape[];
  readonly land: readonly Shape[];
  readonly corners: readonly Shape[];
  readonly pieces: readonly Shape[];
}

export interface StandOutline {
  readonly sail: Shape;
  readonly hull: Shape;
  readonly tracePiers: () => readonly Shape[];
  readonly traceWholePiers: () => readonly Shape[];
}

function sumOver<TItem>(
  items: readonly TItem[],
  measure: (item: TItem) => number,
  most = Infinity,
): number {
  let total = 0;
  for (const item of items) {
    total += measure(item);
    if (total >= most) return total;
  }
  return total;
}

// @FollowsBlueprint utils-geometry
export function measureStrain(
  { sail, hull, tracePiers, traceWholePiers }: StandOutline,
  {
    frame,
    shores,
    forbidden,
    forbiddenWeight,
    taken,
    takenPiers,
    land,
    corners,
    pieces,
  }: Surroundings,
  most = Infinity,
): number {
  const clash = (shape: Shape) => measureClash(sail, shape) + measureClash(hull, shape);
  const costs = [
    () => (measureSpill(sail, frame) + measureSpill(hull, frame)) * forbiddenWeight,
    () => sumOver(forbidden, clash, most / forbiddenWeight) * forbiddenWeight,
    () => sumOver(taken, clash) * CROWDED_WEIGHT,
    () => sumOver(shores, (shore) => measureSpill(hull, shore)),
    () => sumOver(corners, clash) * CORNER_WEIGHT,
    () =>
      sumOver(
        land,
        (tile) => measureClash(hull, tile) + measureClash(sail, tile) * SAIL_OVER_LAND_WEIGHT,
      ),
    () =>
      sumOver(
        pieces,
        (figure) => measureClash(sail, figure) * CROWDED_WEIGHT + measureClash(hull, figure),
      ),
    () => sumOver(tracePiers(), (pier) => measureClash(sail, pier)),
    () =>
      sumOver(traceWholePiers(), (pier) =>
        sumOver(takenPiers, (other) => measureClash(pier, other)),
      ) * CROSSED_PIER_WEIGHT,
  ];
  let strain = 0;
  for (const cost of costs) {
    strain += cost();
    if (strain >= most) return strain;
  }
  return strain;
}
