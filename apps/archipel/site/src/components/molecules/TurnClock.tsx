import { GameIcon } from '@site/components/atoms/GameIcon';
import { TimeLeft } from '@site/components/atoms/RunningClock';
import { clsx } from 'clsx';

interface TurnClockProps {
  readonly deadline: string | null;
  readonly place: 'strip' | 'seats' | 'crowded-seats';
}

const FACE_BY_PLACE = {
  strip:
    'h-9.5 gap-[7px] rounded-full pr-3.5 pl-[11px] narrow:pr-2.5 narrow:pl-2 text-[1.375rem] shadow-raised lg:h-12 lg:gap-2 lg:pr-4.5 lg:text-[1.75rem]',
  seats: 'min-w-0 flex-1 justify-center gap-[5px] rounded-tile text-[1.6875rem] shadow-tile',
  'crowded-seats':
    'min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-tile text-[1.375rem] narrow:text-lg shadow-tile',
} as const;
const CLOCK_ICON_SIZE = 20;
const PAUSE_ICON_SIZE = 24;

// @FollowsBlueprint molecule-presentational
export function TurnClock({ deadline, place }: TurnClockProps) {
  return (
    <span
      role="timer"
      className={clsx('bg-panel-face flex items-center leading-none', FACE_BY_PLACE[place])}
    >
      {deadline === null ? (
        <GameIcon concept="ui.pause" size={PAUSE_ICON_SIZE} className="text-ink-soft" />
      ) : (
        <>
          <GameIcon
            concept="ui.clock"
            size={CLOCK_ICON_SIZE}
            className="text-ink-soft [&>circle]:fill-current [&>path]:stroke-panel shrink-0"
          />
          <TimeLeft deadline={deadline} />
        </>
      )}
    </span>
  );
}
