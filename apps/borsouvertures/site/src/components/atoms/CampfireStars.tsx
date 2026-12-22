import { listDecorBits } from '@/lib/decor-bits.core';

const STARS = listDecorBits({
  count: 16,
  seed: 41,
  area: { left: 0, top: 80, width: 375, height: 156 },
  size: 2,
  delayMs: { start: 0, spread: -3000, step: 0 },
});

// @FollowsBlueprint atom-generated-illustration
export function CampfireStars() {
  return (
    <svg
      viewBox="0 0 375 390"
      preserveAspectRatio="xMidYMax slice"
      className="block size-full overflow-visible"
      aria-hidden="true"
    >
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
    </svg>
  );
}
