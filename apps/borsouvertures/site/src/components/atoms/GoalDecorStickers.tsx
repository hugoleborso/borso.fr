import { listDecorBits } from '@/lib/decor-bits.core';

const STICKERS = listDecorBits({
  count: 24,
  seed: 21,
  area: { left: 0, top: 0, width: 100, height: 100 },
  size: 1,
  tiltDegrees: 65,
  delayMs: { start: 420, spread: 0, step: 58 },
});
const STICKER_CLASS =
  'absolute -ml-8 -mt-8 border-3 border-outline shadow-goal-badge motion-safe:animate-[s-stick_260ms_cubic-bezier(0.5,0,0.2,1.25)_both]';

const STICKER_CLASSES = [
  STICKER_CLASS + ' size-16 rounded-full bg-shard-first',
  STICKER_CLASS + ' size-16 rounded-2xl bg-shard-second',
  STICKER_CLASS + ' size-16 rounded-full rounded-bl-md bg-shard-third',
  STICKER_CLASS + ' size-16 rounded-3xl rounded-tl-md bg-shard-fourth',
  STICKER_CLASS + ' w-19 h-9.5 rounded-full bg-surface',
];

// @FollowsBlueprint atom-generated-illustration
export function GoalDecorStickers() {
  return (
    <>
      {STICKERS.map((sticker) => (
        <span
          key={sticker.id}
          className={STICKER_CLASSES[sticker.order % STICKER_CLASSES.length]}
          style={{
            left: `${String(sticker.x)}%`,
            top: `${String(sticker.y)}%`,
            rotate: `${String(sticker.turnDegrees)}deg`,
            scale: String(sticker.size),
            animationDelay: sticker.delay,
          }}
        />
      ))}
    </>
  );
}
