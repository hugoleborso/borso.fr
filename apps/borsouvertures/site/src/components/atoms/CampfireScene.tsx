import { listDecorBits } from '@/lib/decor-bits.core';

const STARS = listDecorBits({
  count: 16,
  seed: 41,
  area: { left: 0, top: 80, width: 375, height: 156 },
  size: 2,
  delayMs: { start: 0, spread: -3000, step: 0 },
});
const TREES = [
  { left: 15, foot: 326 },
  { left: 52, foot: 338 },
  { left: 300, foot: 332 },
  { left: 345, foot: 320 },
];

// @FollowsBlueprint atom-generated-illustration
export function CampfireScene() {
  return (
    <svg
      viewBox="0 0 375 390"
      preserveAspectRatio="xMidYMax slice"
      className="block size-full overflow-visible"
      aria-hidden="true"
    >
      <circle cx="294" cy="127" r="23" fill="#ffe08a" />
      <circle cx="282" cy="120" r="21" className="fill-page" />
      {STARS.map((star) => (
        <circle
          key={star.id}
          cx={star.x}
          cy={star.y}
          r={star.size}
          fill="#ffe08a"
          className="motion-safe:animate-[w-twinkle_3s_ease-in-out_infinite_alternate]"
          style={{ animationDelay: star.delay }}
        />
      ))}
      <ellipse cx="360" cy="430" rx="210" ry="150" fill="#1b4d3f" />
      <ellipse cx="20" cy="420" rx="230" ry="150" fill="#1f5847" />
      {TREES.map(({ left, foot }) => (
        <g
          key={left}
          className="fill-deep"
          transform={`translate(${String(left)} ${String(foot)})`}
        >
          <polygon points="-20,0 20,0 0,-34" />
          <polygon points="-16,-18 16,-18 0,-48" />
          <polygon points="-11,-36 11,-36 0,-60" />
        </g>
      ))}
      <g className="origin-center [transform-box:fill-box] motion-safe:animate-[w-glow_2.6s_ease-in-out_infinite_alternate]">
        <circle cx="101" cy="239" r="115" fill="#2a6450" />
        <circle cx="101" cy="239" r="79" fill="#3b7557" />
      </g>
      <ellipse cx="190" cy="458" rx="320" ry="110" fill="#2f6b52" />
    </svg>
  );
}
