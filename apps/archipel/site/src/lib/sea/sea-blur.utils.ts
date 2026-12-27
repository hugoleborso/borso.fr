export type GridEdge = (index: number, size: number) => number;

export interface Grid {
  readonly columns: number;
  readonly rows: number;
  readonly values: Float32Array;
}

const REACH_IN_SIGMAS = 3;
const BOTH_SIDES = 2;

export function weighNeighbours(sigma: number): Float32Array {
  const reach = Math.ceil(sigma * REACH_IN_SIGMAS);
  const weights = Float32Array.from({ length: BOTH_SIDES * reach + 1 }, (_, index) => {
    const distance = (index - reach) / sigma;
    return Math.exp(-(distance * distance) / BOTH_SIDES);
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

export function wrapInside(index: number, size: number): number {
  return ((index % size) + size) % size;
}

export function clampInside(index: number, size: number): number {
  return Math.min(Math.max(index, 0), size - 1);
}

export function blurAlong(
  values: Float32Array,
  line: { readonly size: number; readonly step: number },
  across: { readonly size: number; readonly step: number },
  weights: Float32Array,
  edge: GridEdge,
): Float32Array {
  const reach = (weights.length - 1) / BOTH_SIDES;
  const sources = Int32Array.from(
    { length: line.size + BOTH_SIDES * reach },
    (_, index) => edge(index - reach, line.size) * line.step,
  );
  const targets = Int32Array.from({ length: line.size }, (_, index) => index * line.step);
  const blurred = new Float32Array(values.length);
  for (let row = 0; row < across.size; row += 1) {
    const start = row * across.step;
    const padded = Float32Array.from(sources, (source) => Number(values[start + source]));
    for (const [index, target] of targets.entries()) {
      let sum = 0;
      for (let offset = 0; offset < weights.length; offset += 1) {
        sum += Number(weights[offset]) * Number(padded[index + offset]);
      }
      blurred[start + target] = sum;
    }
  }
  return blurred;
}

// @FollowsBlueprint utils-pure-module
export function blurGrid({ columns, rows, values }: Grid, sigma: number, edge: GridEdge): Grid {
  const weights = weighNeighbours(sigma);
  const along = { size: columns, step: 1 };
  const down = { size: rows, step: columns };
  const once = blurAlong(values, along, down, weights, edge);
  return { columns, rows, values: blurAlong(once, down, along, weights, edge) };
}
