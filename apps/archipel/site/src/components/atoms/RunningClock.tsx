import { useCountdown, useElapsed } from '@site/lib/countdown.hook';

interface TimeLeftProps {
  readonly deadline: string;
}

interface TimeSinceProps {
  readonly since: string;
}

// @FollowsBlueprint atom-plain
export function TimeLeft({ deadline }: TimeLeftProps) {
  return useCountdown(deadline);
}

export function TimeSince({ since }: TimeSinceProps) {
  return useElapsed(since);
}
