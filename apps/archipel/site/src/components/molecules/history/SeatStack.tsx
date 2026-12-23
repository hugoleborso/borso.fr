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
}

const SHOWN_FROM_ROOM_FOR_STEPS_OF_20_PX = [
  'flex',
  'hidden @min-[48px]:flex',
  'hidden @min-[68px]:flex',
  'hidden @min-[88px]:flex',
  'hidden @min-[108px]:flex',
  'hidden @min-[128px]:flex',
] as const;

const COUNT_CHIP_WHILE_WHOLE_DISCS_FIT = [
  'flex @min-[48px]:hidden',
  'hidden @min-[48px]:@max-[68px]:flex',
  'hidden @min-[68px]:@max-[88px]:flex',
  'hidden @min-[88px]:@max-[108px]:flex',
  'hidden @min-[108px]:@max-[128px]:flex',
] as const;

const COUNT_CHIP_OF_A_CROWD = 'hidden @min-[128px]:flex';
const MOST_DISCS_IN_A_ROW = SHOWN_FROM_ROOM_FOR_STEPS_OF_20_PX.length;

// @FollowsBlueprint molecule-presentational
export function SeatStack({ seats }: SeatStackProps) {
  const isCrowded = seats.length > MOST_DISCS_IN_A_ROW;
  const drawn = isCrowded ? seats.slice(0, MOST_DISCS_IN_A_ROW - 1) : seats;
  const lastIndex = isCrowded ? drawn.length : drawn.length - 1;
  const chips = isCrowded
    ? [...COUNT_CHIP_WHILE_WHOLE_DISCS_FIT, COUNT_CHIP_OF_A_CROWD]
    : COUNT_CHIP_WHILE_WHOLE_DISCS_FIT.slice(0, Math.max(lastIndex, 0));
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
      {chips.map((visibility, shown) => (
        <span
          key={visibility}
          aria-hidden="true"
          className={clsx(
            visibility,
            'bg-parchment-deep border-parchment-edge text-ink size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs leading-none tracking-tight',
          )}
        >
          {`+${seats.length - shown}`}
        </span>
      ))}
    </span>
  );
}
