import type { PlayerColour } from '@domain/game-settings.types';
import { AwardIcon } from '@site/components/molecules/AwardIcon';
import type { HeldAward } from '@site/lib/held-awards.core';

interface HeldAwardIconsProps {
  readonly awards: readonly HeldAward[];
  readonly colour: PlayerColour | null;
  readonly size: number;
}

// @FollowsBlueprint molecule-presentational
export function HeldAwardIcons({ awards, colour, size }: HeldAwardIconsProps) {
  return awards.map(({ concept }) => (
    <AwardIcon key={concept} concept={concept} colour={colour} size={size} />
  ));
}
