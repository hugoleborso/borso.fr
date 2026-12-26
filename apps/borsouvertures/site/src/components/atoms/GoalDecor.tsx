import { listDecorBits } from '@/lib/decor-bits.core';

const STARS = [
  { edge: 'top', count: 14, seed: 13, area: { left: 0, top: 0, width: 375, height: 160 } },
  { edge: 'left', count: 6, seed: 29, area: { left: 0, top: 165, width: 30, height: 395 } },
  { edge: 'right', count: 6, seed: 41, area: { left: 350, top: 165, width: 25, height: 395 } },
].flatMap(({ edge, ...spec }) =>
  listDecorBits({ ...spec, size: 2.5, delayMs: { start: 300, spread: 600, step: 60 } }).map(
    (star) => ({ ...star, id: `${edge}-${star.id}` }),
  ),
);

const LANTERNS = [
  { id: 'left-1', x: 4, y: 58, size: 1.2, delay: '1000ms' },
  { id: 'left-2', x: 14, y: 156, size: 0.7, delay: '1450ms' },
  { id: 'left-3', x: -2, y: 268, size: 1.3, delay: '1200ms' },
  { id: 'left-4', x: 18, y: 362, size: 0.9, delay: '1650ms' },
  { id: 'right-1', x: 340, y: 146, size: 0.9, delay: '1300ms' },
  { id: 'right-2', x: 346, y: 228, size: 1.2, delay: '1100ms' },
  { id: 'right-3', x: 328, y: 318, size: 0.8, delay: '1550ms' },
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
