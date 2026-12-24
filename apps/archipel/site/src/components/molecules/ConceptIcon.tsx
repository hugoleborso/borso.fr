import { memo } from 'react';
import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { isFigureConcept, FIGURE_OF_CONCEPT } from '@site/components/atoms/figure-icons.core';
import { FigureBody } from '@site/components/molecules/FigureBody';
import { frameFigure } from '@site/lib/board/figure-atlas.core';
import { readPaintName } from '@site/styles/player-colours.utils';

interface ConceptIconProps {
  readonly concept: ShownConcept;
  readonly colour: PlayerColour | null;
  readonly size: number;
  readonly x?: number;
  readonly y?: number;
  readonly iconColor?: string;
  readonly className?: string;
}

const FOOT = { x: 0, y: 0 };

// @FollowsBlueprint molecule-presentational
export const ConceptIcon = memo(function ConceptIcon({
  concept,
  colour,
  size,
  x,
  y,
  iconColor,
  className,
}: ConceptIconProps) {
  if (!isFigureConcept(concept)) {
    return (
      <GameIcon concept={concept} size={size} x={x} y={y} color={iconColor} className={className} />
    );
  }
  const sprite = FIGURE_OF_CONCEPT[concept];
  return (
    <svg
      width={size}
      height={size}
      x={x}
      y={y}
      viewBox={frameFigure(sprite)}
      className={className}
      aria-hidden="true"
      data-figure-icon={sprite}
      data-figure-colour={colour}
    >
      <FigureBody
        sprite={sprite}
        colour={colour === null ? null : readPaintName(colour)}
        at={FOOT}
      />
    </svg>
  );
});
