import { formatClock } from '@site/lib/countdown.core';
import { useSecondsLeft } from '@site/lib/countdown.hook';
import { isClockUrgent } from '@site/lib/turn-clock.core';
import { clsx } from 'clsx';

interface TimeLeftProps {
  readonly deadline: string;
}

// @FollowsBlueprint atom-plain
export function TimeLeft({ deadline }: TimeLeftProps) {
  const seconds = useSecondsLeft(deadline);
  return (
    <span className={clsx('font-clock', { 'text-no': isClockUrgent(seconds) })}>
      {formatClock(seconds)}
    </span>
  );
}
