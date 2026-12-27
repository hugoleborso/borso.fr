import { MARK } from '@site/lib/board/board-proportions.utils';

// @FollowsBlueprint atom-plain
export function SeaVeil() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1 -z-1 shadow-[0_0_0_100vmax_var(--color-piece-shadow)]"
      style={{ opacity: MARK.veil.opacity }}
      data-sea-veil
    />
  );
}
