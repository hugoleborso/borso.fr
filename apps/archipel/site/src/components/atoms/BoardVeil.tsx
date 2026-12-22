import { formatVeil } from '@site/lib/board/board-drawing.utils';
import type { Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface BoardVeilProps {
  readonly litTiles: readonly Point[];
}

// @FollowsBlueprint atom-plain
export function BoardVeil({ litTiles }: BoardVeilProps) {
  return (
    <path
      d={formatVeil(litTiles)}
      fillRule="evenodd"
      fillOpacity={MARK.veil.opacity}
      className="fill-piece-shadow pointer-events-none"
      data-veil
    />
  );
}
