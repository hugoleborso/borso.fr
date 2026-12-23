import { GameIcon } from '@site/components/atoms/GameIcon';
import type { HeldAward } from '@site/lib/held-awards.core';

interface HeldAwardIconsProps {
  readonly awards: readonly HeldAward[];
  readonly size: number;
}

// @FollowsBlueprint molecule-presentational
export function HeldAwardIcons({ awards, size }: HeldAwardIconsProps) {
  return awards.map(({ concept }) => (
    <span key={concept} data-award={concept}>
      <GameIcon concept={concept} size={size} className="text-gold-deep" />
    </span>
  ));
}
