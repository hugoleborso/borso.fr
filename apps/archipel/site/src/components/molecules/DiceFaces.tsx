import type { DicePair } from '@domain/dice.types';
import { GameIcon } from '@site/components/atoms/GameIcon';

interface DiceFacesProps {
  readonly dice: DicePair;
  readonly size: number;
  readonly label: string;
}

// @FollowsBlueprint molecule-presentational
export function DiceFaces({ dice, size, label }: DiceFacesProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className="inline-flex items-center gap-1"
      data-dice={`${dice[0]}-${dice[1]}`}
    >
      {dice.map((value, index) => (
        <span key={index} className="bg-ink shadow-card inline-flex rounded-[20%] text-white">
          <GameIcon concept={`die.${value}`} size={size} />
        </span>
      ))}
    </span>
  );
}
