import { listDecorBits } from '@/lib/decor-bits.core';

const DROPS = listDecorBits({
  count: 26,
  seed: 31,
  area: { left: 0, top: 0, width: 375, height: 812 },
  size: 1,
  tiltDegrees: 0,
  delayMs: { start: 500, spread: 800, step: 0 },
});
const DROPLET = { radius: 15, fill: '#ee3a57' };
const FIZZ = { radius: 8, fill: '#ff8fb0' };
const DROP_KINDS = [DROPLET, DROPLET, FIZZ];

// @FollowsBlueprint atom-generated-illustration
export function GoalDecorGrenadine() {
  return (
    <svg
      viewBox="0 0 375 812"
      preserveAspectRatio="xMidYMid slice"
      className="block size-full"
      aria-hidden="true"
    >
      <g className="fill-sheet motion-safe:animate-[g-flood_1100ms_cubic-bezier(0.5,0,0.3,1)_both]">
        <rect x="-600" y="-60" width="1600" height="1100" />
        <rect
          x="-190"
          y="-90"
          width="760"
          height="760"
          rx="334"
          className="origin-center [transform-box:fill-box] motion-safe:animate-[g-roll_3.4s_linear_infinite]"
        />
      </g>
      <circle
        cx="187"
        cy="247"
        r="143"
        fill="#ff8dbf"
        className="origin-center [transform-box:fill-box] motion-safe:animate-[g-blob_800ms_cubic-bezier(0.3,1.6,0.45,1)_640ms_both]"
      />
      {DROPS.map((drop) => {
        const kind = DROP_KINDS[drop.order % DROP_KINDS.length] ?? DROPLET;
        return (
          <circle
            key={drop.id}
            cx={drop.x}
            cy={drop.y}
            r={kind.radius * drop.size}
            fill={kind.fill}
            className="motion-safe:animate-[g-up_1700ms_cubic-bezier(0.2,0.6,0.4,1)_both]"
            style={{ animationDelay: drop.delay }}
          />
        );
      })}
    </svg>
  );
}
