import { listDecorBits } from '@/lib/decor-bits.core';

const STARS = listDecorBits({
  count: 34,
  seed: 13,
  area: { left: 0, top: 0, width: 375, height: 560 },
  size: 2.5,
  delayMs: { start: 300, spread: 0, step: 36 },
});
const LANTERNS_BESIDE_TEXT = 8;
const LEFT_EDGE = { x: 40, y: 290 };

const SCATTERED_LANTERNS = listDecorBits({
  count: 9,
  seed: 88,
  area: { left: 0, top: 50, width: 375, height: 370 },
  size: 1,
  delayMs: { start: 1000, spread: 700, step: 0 },
});

const LANTERNS = [
  ...SCATTERED_LANTERNS.slice(0, LANTERNS_BESIDE_TEXT),
  ...SCATTERED_LANTERNS.slice(LANTERNS_BESIDE_TEXT).map((lantern) => ({
    ...lantern,
    ...LEFT_EDGE,
  })),
];

// @FollowsBlueprint atom-generated-illustration
export function GoalDecor() {
  return (
    <svg
      viewBox="0 0 375 812"
      preserveAspectRatio="xMidYMid slice"
      className="block size-full"
      aria-hidden="true"
    >
      <circle cx="318" cy="93" r="23" fill="#ffe08a" />
      <circle cx="306" cy="86" r="21" className="fill-page" />
      {STARS.map((star) => (
        <circle
          key={star.id}
          cx={star.x}
          cy={star.y}
          r={star.size}
          fill="#ffe08a"
          className="origin-center [transform-box:fill-box] motion-safe:animate-[w-light_500ms_ease-out_both]"
          style={{ animationDelay: star.delay }}
        />
      ))}
      <g className="origin-center [transform-box:fill-box] motion-safe:animate-[w-dawn_1100ms_cubic-bezier(0.3,1.2,0.5,1)_500ms_both]">
        <circle cx="187" cy="276" r="180" fill="#2a6450" />
        <circle cx="187" cy="276" r="134" fill="#4a7d54" />
        <circle cx="187" cy="276" r="88" fill="#86a05c" />
      </g>
      {LANTERNS.map((lantern) => (
        <g
          key={lantern.id}
          className="motion-safe:animate-[w-lantern_2400ms_cubic-bezier(0.2,0.6,0.3,1)_both]"
          style={{ animationDelay: lantern.delay }}
        >
          <g
            transform={`translate(${String(lantern.x)} ${String(lantern.y)}) scale(${String(lantern.size)})`}
          >
            <rect width="24" height="30" rx="9" fill="#ffb05c" />
            <rect x="6" y="7" width="12" height="18" rx="6" fill="#ffe08a" />
            <rect x="3" y="-3" width="18" height="5" rx="2.5" fill="#f2784b" />
          </g>
        </g>
      ))}
      <ellipse cx="30" cy="792" rx="280" ry="210" fill="#1b4d3f" />
      <ellipse cx="260" cy="852" rx="380" ry="210" fill="#2f6b52" />
    </svg>
  );
}
