import { formatAroundDiscs } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface OffTokensClipProps {
  readonly tokens: readonly Point[];
}

export const OFF_TOKENS_CLIP_ID = 'board-off-tokens';

// @FollowsBlueprint atom-plain
export function OffTokensClip({ tokens }: OffTokensClipProps) {
  return (
    <clipPath id={OFF_TOKENS_CLIP_ID}>
      <path d={formatAroundDiscs(tokens, HEX_RADIUS * MARK.token.radius)} clipRule="evenodd" />
    </clipPath>
  );
}
