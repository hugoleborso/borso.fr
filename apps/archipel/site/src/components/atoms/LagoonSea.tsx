import { attachLagoonSea } from '@site/lib/sea/sea-canvas.adapter';

// @FollowsBlueprint atom-plain
export function LagoonSea() {
  return (
    <canvas
      ref={attachLagoonSea}
      aria-hidden="true"
      className="pointer-events-none pinned inset-0 h-full w-full data-[sea=gradient]:hidden"
      data-lagoon-sea
    />
  );
}
