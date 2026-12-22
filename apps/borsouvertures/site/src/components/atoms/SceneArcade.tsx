import { listDecorBits } from '@/lib/decor-bits.core';

const PIXELS = listDecorBits({
  count: 14,
  seed: 77,
  area: { left: 0, top: 70, width: 375, height: 170 },
  size: 9,
  tiltDegrees: 0,
  delayMs: { start: 0, spread: -1600, step: 0 },
});
const PIXEL_CLASS = 'opacity-60 motion-safe:animate-[w-twinkle_1.6s_steps(3)_infinite_alternate]';
const PIXEL_CLASSES = [
  PIXEL_CLASS + ' fill-shard-fourth',
  PIXEL_CLASS + ' fill-shard-first',
  PIXEL_CLASS + ' fill-shard-second',
];
const STRIPE = { count: 16, width: 34, start: -88 };
const STRIPES = Array.from({ length: STRIPE.count }, (_, index) => index);
const STRIPE_CLASSES = ['fill-shard-second', 'fill-shard-third'];

// @FollowsBlueprint atom-generated-illustration
export function SceneArcade() {
  return (
    <svg
      viewBox="0 0 375 390"
      preserveAspectRatio="xMidYMax slice"
      className="block size-full"
      aria-hidden="true"
    >
      <circle cx="98" cy="208" r="150" className="fill-surface" />
      {PIXELS.map((pixel) => (
        <rect
          key={pixel.id}
          x={pixel.x}
          y={pixel.y}
          width={pixel.size}
          height={pixel.size}
          rx="2"
          className={PIXEL_CLASSES[pixel.order % PIXEL_CLASSES.length]}
          style={{ animationDelay: pixel.delay }}
        />
      ))}
      {STRIPES.map((stripe) => (
        <rect
          key={stripe}
          x={STRIPE.start + stripe * STRIPE.width}
          y="340"
          width={STRIPE.width}
          height="50"
          className={STRIPE_CLASSES[stripe % STRIPE_CLASSES.length]}
        />
      ))}
    </svg>
  );
}
