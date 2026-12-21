import type { PlayerColour } from '@domain/game-settings.types';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { clsx } from 'clsx';

export interface StackedSeat {
  readonly key: string;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isBot: boolean;
}

interface SeatStackProps {
  readonly seats: readonly StackedSeat[];
  readonly isTight?: boolean;
  readonly isShrinkable?: boolean;
}

// @FollowsBlueprint molecule-presentational
export function SeatStack({ seats, isTight = false, isShrinkable = false }: SeatStackProps) {
  const lastIndex = seats.length - 1;
  return (
    <span
      className={clsx('flex', isShrinkable ? 'min-w-0 shrink' : 'shrink-0')}
      data-testid="seat-stack"
    >
      {seats.map((seat, index) => {
        const disc = (
          <SeatDisc nickname={seat.nickname} colour={seat.colour} isBot={seat.isBot} size="small" />
        );
        if (index === lastIndex) return <span key={seat.key}>{disc}</span>;
        return (
          <span
            key={seat.key}
            className={clsx(
              isTight ? 'w-4' : 'w-5',
              isShrinkable ? 'min-w-0.5 shrink' : 'shrink-0',
            )}
          >
            {disc}
          </span>
        );
      })}
    </span>
  );
}
