export interface Shard {
  id: string;
  shiftX: string;
  shiftY: string;
  turn: string;
  toneIndex: number;
}

const FULL_TURN_DEGREES = 360;
const HALF_TURN_DEGREES = 180;
const GOLDEN_TURN_DEGREES = 137.5;
const REACH_BY_RING = { far: 1, near: 0.68, middle: 0.84 };
const REACH_SHARES = Object.values(REACH_BY_RING);
const SPIN_DEGREES = 220;

// @FollowsBlueprint core-projection
export function listShards(count: number, reachPixels: number, toneCount: number): Shard[] {
  return Array.from({ length: count }, (_, index) => {
    const degrees = (index * GOLDEN_TURN_DEGREES) % FULL_TURN_DEGREES;
    const radians = (degrees / HALF_TURN_DEGREES) * Math.PI;
    const reach = reachPixels * Number(REACH_SHARES[index % REACH_SHARES.length]);
    return {
      id: `shard-${String(index)}`,
      shiftX: `${String(Math.round(Math.cos(radians) * reach))}px`,
      shiftY: `${String(Math.round(Math.sin(radians) * reach))}px`,
      turn: `${String(Math.round(degrees + SPIN_DEGREES))}deg`,
      toneIndex: index % toneCount,
    };
  });
}
