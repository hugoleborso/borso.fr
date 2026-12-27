import type { PlayerColour } from '@domain/game-settings.types';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';

interface AwardIconProps {
  readonly concept: ShownConcept;
  readonly colour: PlayerColour | null;
  readonly size: number;
}

// @FollowsBlueprint molecule-presentational
export function AwardIcon({ concept, colour, size }: AwardIconProps) {
  return (
    <span
      className="bg-sun text-ink-on-panel rounded-chip inline-flex shrink-0 items-center justify-center"
      data-award={concept}
    >
      <ConceptIcon concept={concept} colour={colour} size={size} />
    </span>
  );
}
