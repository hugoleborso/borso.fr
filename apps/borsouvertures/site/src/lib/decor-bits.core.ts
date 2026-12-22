export interface DecorSpec {
  count: number;
  seed: number;
  area: { left: number; top: number; width: number; height: number };
  size: number;
  tiltDegrees: number;
  delayMs: { start: number; spread: number; step: number };
}

export interface DecorBit {
  id: string;
  order: number;
  x: number;
  y: number;
  size: number;
  turnDegrees: number;
  delay: string;
}

const GENERATOR_MULTIPLIER = 16807;
const GENERATOR_MODULUS = 2147483647;
const SEED_STEP = 7919;
const WARM_UP_DRAWS = 5;
const COLUMNS_PER_BIT = 0.6;
const SCATTER_STEP = 11;
const CELL_MARGIN = 0.15;
const CELL_SPREAD = 0.7;
const SMALLEST_SCALE = 0.6;
const SCALE_SPREAD = 0.9;
const HALF = 0.5;
const TENTHS = 10;

function roundToTenth(value: number): number {
  return Math.round(value * TENTHS) / TENTHS;
}

function buildDraw(seed: number): () => number {
  let current = seed * SEED_STEP;
  function draw(): number {
    current = (current * GENERATOR_MULTIPLIER) % GENERATOR_MODULUS;
    return current / GENERATOR_MODULUS;
  }
  for (let warmUp = 0; warmUp < WARM_UP_DRAWS; warmUp += 1) draw();
  return draw;
}

// @FollowsBlueprint core-projection
export function listDecorBits(spec: DecorSpec): DecorBit[] {
  const { count, area, delayMs } = spec;
  const draw = buildDraw(spec.seed);
  const columnCount = Math.ceil(Math.sqrt(count * COLUMNS_PER_BIT));
  const rowCount = Math.ceil(count / columnCount);
  return Array.from({ length: count }, (_, order) => {
    const cell = (order * SCATTER_STEP) % count;
    const column = cell % columnCount;
    const row = Math.floor(cell / columnCount);
    const leftShare = (column + CELL_MARGIN + draw() * CELL_SPREAD) / columnCount;
    const topShare = (row + CELL_MARGIN + draw() * CELL_SPREAD) / rowCount;
    return {
      id: `bit-${String(order)}`,
      order,
      x: roundToTenth(area.left + leftShare * area.width),
      y: roundToTenth(area.top + topShare * area.height),
      turnDegrees: Math.round((draw() - HALF) * spec.tiltDegrees),
      size: roundToTenth(spec.size * (SMALLEST_SCALE + draw() * SCALE_SPREAD)),
      delay: `${String(Math.round(delayMs.start + draw() * delayMs.spread + order * delayMs.step))}ms`,
    };
  });
}
