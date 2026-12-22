import { listDecorBits } from '@/lib/decor-bits.core';

const BUBBLES = listDecorBits({
  count: 9,
  seed: 9,
  area: { left: 0, top: 226, width: 375, height: 117 },
  size: 6,
  tiltDegrees: 0,
  delayMs: { start: 0, spread: -2400, step: 0 },
});
const SCALLOP = { count: 16, step: 62, start: -127 };
const SCALLOPS = Array.from(
  { length: SCALLOP.count },
  (_, index) => SCALLOP.start + index * SCALLOP.step,
);

// @FollowsBlueprint atom-generated-illustration
export function SceneGrenadine() {
  return (
    <svg
      viewBox="0 0 375 390"
      preserveAspectRatio="xMidYMax slice"
      className="block size-full"
      aria-hidden="true"
    >
      {BUBBLES.map((bubble) => (
        <circle
          key={bubble.id}
          cx={bubble.x}
          cy={bubble.y}
          r={bubble.size}
          className="fill-deep motion-safe:animate-[g-bob_2.4s_ease-in-out_infinite_alternate]"
          style={{ animationDelay: bubble.delay }}
        />
      ))}
      <g className="fill-sheet motion-safe:animate-[g-slosh_9s_linear_infinite]">
        {SCALLOPS.map((scallop) => (
          <circle key={scallop} cx={scallop} cy="391" r="37" />
        ))}
      </g>
    </svg>
  );
}
