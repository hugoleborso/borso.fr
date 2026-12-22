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
const SHARD_REACH_SHARE = 0.5;
const SHARE_DIGITS = 3;

function writeBoardShare(share: number): string {
  return `calc(var(--board-size) * ${share.toFixed(SHARE_DIGITS)})`;
}

// @FollowsBlueprint core-projection
export function listShards(count: number, toneCount: number): Shard[] {
  return Array.from({ length: count }, (_, index) => {
    const degrees = (index * GOLDEN_TURN_DEGREES) % FULL_TURN_DEGREES;
    const radians = (degrees / HALF_TURN_DEGREES) * Math.PI;
    const reach = SHARD_REACH_SHARE * Number(REACH_SHARES[index % REACH_SHARES.length]);
    return {
      id: `shard-${String(index)}`,
      shiftX: writeBoardShare(Math.cos(radians) * reach),
      shiftY: writeBoardShare(Math.sin(radians) * reach),
      turn: `${String(Math.round(degrees + SPIN_DEGREES))}deg`,
      toneIndex: index % toneCount,
    };
  });
}
