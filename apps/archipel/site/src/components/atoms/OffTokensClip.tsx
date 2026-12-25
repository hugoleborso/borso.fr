import { formatAroundDiscs } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { raiseAbove } from '@site/lib/board/board-tilt.utils';

interface OffTokensClipProps {
  readonly tokens: readonly Point[];
  readonly radius: number;
}

export const OFF_TOKENS_CLIP_ID = 'board-off-tokens';

// @FollowsBlueprint atom-plain
export function OffTokensClip({ tokens, radius }: OffTokensClipProps) {
  const tops = tokens.map((token) => raiseAbove(token, HEX_RADIUS * MARK.token.thickness));
  return (
    <clipPath id={OFF_TOKENS_CLIP_ID}>
      <path d={formatAroundDiscs(tops, radius)} clipRule="evenodd" />
    </clipPath>
  );
}
