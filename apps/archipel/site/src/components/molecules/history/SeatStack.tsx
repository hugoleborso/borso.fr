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
  readonly isFitted?: boolean;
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

function drawDisc(seat: StackedSeat) {
  return <SeatDisc nickname={seat.nickname} colour={seat.colour} isBot={seat.isBot} size="small" />;
}

// @FollowsBlueprint molecule-presentational
export function SeatStack({ seats, isFitted = false }: SeatStackProps) {
  const lastIndex = seats.length - 1;
  if (!isFitted) {
    return (
      <span className="flex shrink-0" data-testid="seat-stack">
        {seats.map((seat, index) => (
          <span key={seat.key} className={index === lastIndex ? undefined : 'w-5 shrink-0'}>
            {drawDisc(seat)}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="@container flex min-w-0 flex-1 justify-end" data-testid="seat-stack">
      {seats.map((seat, index) => (
        <span
          key={seat.key}
          className={clsx(
            SHOWN_FROM_ROOM_FOR_STEPS_OF_20_PX[Math.min(index + 1, lastIndex)],
            'shrink-0',
            {
              'w-5': index < lastIndex,
            },
          )}
        >
          {drawDisc(seat)}
        </span>
      ))}
      {COUNT_CHIP_WHILE_WHOLE_DISCS_FIT.slice(0, Math.max(lastIndex, 0)).map(
        (visibility, shown) => (
          <span
            key={visibility}
            aria-hidden="true"
            className={clsx(
              visibility,
              'font-display bg-parchment-deep border-parchment-edge text-ink size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm leading-none',
            )}
          >
            {`+${seats.length - shown}`}
          </span>
        ),
      )}
    </span>
  );
}
