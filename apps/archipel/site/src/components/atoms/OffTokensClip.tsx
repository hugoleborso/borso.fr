import { formatAroundDiscs } from '@site/lib/board/board-drawing.utils';
import type { Point } from '@site/lib/board/board-geometry.core';

interface OffTokensClipProps {
  readonly tokens: readonly Point[];
  readonly radius: number;
}

export const OFF_TOKENS_CLIP_ID = 'board-off-tokens';

// @FollowsBlueprint atom-plain
export function OffTokensClip({ tokens, radius }: OffTokensClipProps) {
  return (
    <clipPath id={OFF_TOKENS_CLIP_ID}>
      <path d={formatAroundDiscs(tokens, radius)} clipRule="evenodd" />
    </clipPath>
  );
}
