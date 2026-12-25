import { OFF_TOKENS_CLIP_ID } from '@site/components/atoms/OffTokensClip';
import { FigureShadow } from '@site/components/molecules/FigureShadow';
import type { Point } from '@site/lib/board/board-geometry.core';
import type { FigureSprite } from '@site/lib/board/figure-atlas.core';

interface FigureShadowsProps {
  readonly fallsOnTokens?: boolean;
  readonly figures: readonly {
    readonly key: string;
    readonly sprite: FigureSprite;
    readonly at: Point;
    readonly isPlanned?: boolean;
    readonly scale?: number;
  }[];
}

// @FollowsBlueprint molecule-presentational
export function FigureShadows({ figures, fallsOnTokens = false }: FigureShadowsProps) {
  return (
    <g
      clipPath={fallsOnTokens ? undefined : `url(#${OFF_TOKENS_CLIP_ID})`}
      className="pointer-events-none"
    >
      {figures.map(({ key, sprite, at, isPlanned = false, scale }) => (
        <FigureShadow key={key} sprite={sprite} at={at} scale={scale} isPlanned={isPlanned} />
      ))}
    </g>
  );
}
