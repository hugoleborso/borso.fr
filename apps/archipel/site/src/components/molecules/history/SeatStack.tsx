import type { PlayerColour } from '@domain/game-settings.types';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import { clsx } from 'clsx';
import { describeSeatStack } from './seat-stack.core';

export interface StackedSeat {
  readonly key: string;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isBot: boolean;
}

interface SeatStackProps {
  readonly seats: readonly StackedSeat[];
}

const SHOWN_FROM_ROOM_FOR_STEPS_OF_20_PX = [
  'flex',
  'hidden @min-[48px]:flex',
  'hidden @min-[68px]:flex',
  'hidden @min-[88px]:flex',
  'hidden @min-[108px]:flex',
  'hidden @min-[128px]:flex',
] as const;

const COUNT_CHIP_BY_ROOM = [
  'flex @min-[48px]:hidden',
  'hidden @min-[48px]:@max-[68px]:flex',
  'hidden @min-[68px]:@max-[88px]:flex',
  'hidden @min-[88px]:@max-[108px]:flex',
  'hidden @min-[108px]:@max-[128px]:flex',
  'hidden @min-[128px]:flex',
] as const;

// @FollowsBlueprint molecule-presentational
export function SeatStack({ seats }: SeatStackProps) {
  const { drawn, lastIndex, chipCount } = describeSeatStack(seats);
  return (
    <span className="@container flex min-w-0 flex-1 justify-end" data-testid="seat-stack">
      {drawn.map((seat, index) => (
        <span
          key={seat.key}
          className={clsx(
            SHOWN_FROM_ROOM_FOR_STEPS_OF_20_PX[Math.min(index + 1, lastIndex)],
            'shrink-0',
            { 'w-5': index < lastIndex },
          )}
        >
          <SeatDisc nickname={seat.nickname} colour={seat.colour} isBot={seat.isBot} size="small" />
        </span>
      ))}
      {COUNT_CHIP_BY_ROOM.slice(0, chipCount).map((visibility, shown) => (
        <span
          key={visibility}
          aria-hidden="true"
          className={clsx(
            visibility,
            'on-panel bg-pale size-7 shrink-0 items-center justify-center rounded-full text-xs leading-none tracking-tight',
          )}
        >
          {`+${seats.length - shown}`}
        </span>
      ))}
    </span>
  );
}
