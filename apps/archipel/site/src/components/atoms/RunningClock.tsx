import { useCountdown, useElapsed } from '@site/lib/countdown.hook';

interface TimeLeftProps {
  readonly deadline: string;
}

interface TimeSinceProps {
  readonly since: string;
}

// @FollowsBlueprint atom-plain
export function TimeLeft({ deadline }: TimeLeftProps) {
  return <span className="font-clock">{useCountdown(deadline)}</span>;
}

export function TimeSince({ since }: TimeSinceProps) {
  return <span className="font-clock">{useElapsed(since)}</span>;
}
