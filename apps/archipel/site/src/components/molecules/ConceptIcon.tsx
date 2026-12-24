import { memo } from 'react';
import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { isFigureConcept, listIconFigures } from '@site/components/atoms/figure-icons.core';
import { FigureBody } from '@site/components/molecules/FigureBody';
import { frameFigures } from '@site/lib/board/figure-atlas.core';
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
  const figures = listIconFigures(concept);
  const paint = colour === null ? null : readPaintName(colour);
  return (
    <svg
      width={size * figures.length}
      height={size}
      x={x}
      y={y}
      viewBox={frameFigures(figures)}
      className={className}
      aria-hidden="true"
      data-figure-icon={figures.map(({ sprite }) => sprite).join(' ')}
      data-figure-colour={colour}
    >
      {figures.map(({ sprite, at }) => (
        <FigureBody key={sprite} sprite={sprite} colour={paint} at={at} />
      ))}
    </svg>
  );
});
