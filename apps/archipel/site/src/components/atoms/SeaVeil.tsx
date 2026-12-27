import { MARK } from '@site/lib/board/board-proportions.utils';

// @FollowsBlueprint atom-plain
export function SeaVeil() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1 -z-1 outline-piece-shadow outline-[100vmax]"
      style={{ opacity: MARK.veil.opacity }}
      data-sea-veil
    />
  );
}
