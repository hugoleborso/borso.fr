import type { PlayerColour } from '@domain/game-settings.types';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';

export interface StackedSeat {
  readonly key: string;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isBot: boolean;
}

interface SeatStackProps {
  readonly seats: readonly StackedSeat[];
}

// @FollowsBlueprint molecule-presentational
export function SeatStack({ seats }: SeatStackProps) {
  return (
    <span className="flex shrink-0 -space-x-2">
      {seats.map((seat) => (
        <SeatDisc
          key={seat.key}
          nickname={seat.nickname}
          colour={seat.colour}
          isBot={seat.isBot}
          size="small"
        />
      ))}
    </span>
  );
}
