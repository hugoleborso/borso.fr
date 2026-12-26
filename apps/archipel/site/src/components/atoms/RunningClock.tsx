import { formatClock } from '@site/lib/countdown.core';
import { useElapsed, useSecondsLeft } from '@site/lib/countdown.hook';
import { isClockUrgent } from '@site/lib/turn-clock.core';
import { clsx } from 'clsx';

interface TimeLeftProps {
  readonly deadline: string;
}

interface TimeSinceProps {
  readonly since: string;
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

export function TimeSince({ since }: TimeSinceProps) {
  return <span className="font-clock">{useElapsed(since)}</span>;
}
