import { listDecorBits } from '@/lib/decor-bits.core';

const CHIPS = listDecorBits({
  count: 34,
  seed: 5,
  area: { left: 0, top: 0, width: 375, height: 812 },
  size: 1,
  tiltDegrees: 360,
  delayMs: { start: 700, spread: 700, step: 0 },
});
const RAY = { count: 12, turn: 30 };
const RAY_TURNS = Array.from({ length: RAY.count }, (_, index) => index * RAY.turn);
const CHIP_CLASSES = [
  'fill-shard-first',
  'fill-shard-second',
  'fill-shard-third',
  'fill-shard-first',
  'fill-shard-second',
  'fill-shard-fourth',
];

const RING_CLASS =
  'origin-center [transform-box:fill-box] motion-safe:animate-[a-slam_420ms_cubic-bezier(0.15,1.35,0.35,1)_both]';

const RING_CLASSES = {
  outer: RING_CLASS + ' fill-shard-second',
  inner: RING_CLASS + ' fill-surface',
};

// @FollowsBlueprint atom-generated-illustration
export function GoalDecorArcade() {
  return (
    <svg
      viewBox="0 0 375 812"
      preserveAspectRatio="xMidYMid slice"
      className="block size-full"
      aria-hidden="true"
    >
      <g className="fill-page [transform-origin:187px_268px] motion-safe:animate-[a-turn_14s_linear_infinite]">
        {RAY_TURNS.map((turn) => (
          <polygon
            key={turn}
            points="187,268 121,900 253,900"
            transform={`rotate(${String(turn)} 187 268)`}
          />
        ))}
      </g>
      <circle
        cx="187"
        cy="268"
        r="145"
        className={RING_CLASSES.outer}
        style={{ animationDelay: '60ms' }}
      />
      <circle
        cx="187"
        cy="268"
        r="118"
        className={RING_CLASSES.inner}
        style={{ animationDelay: '160ms' }}
      />
      {CHIPS.map((chip) => (
        <g
          key={chip.id}
          className="motion-safe:animate-[a-rain_1500ms_cubic-bezier(0.3,0.2,0.5,1)_both]"
          style={{ animationDelay: chip.delay }}
        >
          <rect
            x="-8"
            y="-8"
            width="16"
            height="16"
            rx="4"
            transform={`translate(${String(chip.x)} ${String(chip.y)}) rotate(${String(chip.turnDegrees)}) scale(${String(chip.size)})`}
            className={CHIP_CLASSES[chip.order % CHIP_CLASSES.length]}
          />
        </g>
      ))}
    </svg>
  );
}
