import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';

interface TurnMarkProps {
  readonly isSmall?: boolean;
}

// @FollowsBlueprint molecule-presentational
export function TurnMark({ isSmall = false }: TurnMarkProps) {
  return (
    <span
      className={clsx(
        'bg-gold text-gold-ink ring-gold-ink inline-flex shrink-0 items-center justify-center rounded-full ring-1',
        isSmall ? 'size-3.5' : 'size-4',
      )}
      data-turn-mark
    >
      <GameIcon concept="marker.turn" size={10} className="fill-current" />
    </span>
  );
}
