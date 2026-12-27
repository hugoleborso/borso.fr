const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const HOURS_COUNTED_IN_DAYS_FROM = 48;

export type TimeLeft =
  | { readonly unit: 'days' | 'hours' | 'minutes'; readonly amount: number }
  | { readonly unit: 'none' };

export function computeServerNow(serverNow: string, readAt: number, clientNow: number): Date {
  return new Date(Date.parse(serverNow) + clientNow - readAt);
}

// @FollowsBlueprint core-countdown-from-two-instants
export function selectTimeLeft(closesAt: string | null, now: Date): TimeLeft | null {
  if (closesAt === null) return null;
  const milliseconds = Date.parse(closesAt) - now.getTime();
  if (milliseconds <= 0) return { unit: 'none' };
  const minutes = Math.floor(milliseconds / MILLISECONDS_PER_MINUTE);
  if (minutes < MINUTES_PER_HOUR) return { unit: 'minutes', amount: Math.max(minutes, 1) };
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_COUNTED_IN_DAYS_FROM) return { unit: 'hours', amount: hours };
  return { unit: 'days', amount: Math.floor(hours / HOURS_PER_DAY) };
}

const LABEL_KEY_BY_UNIT = {
  days: 'tasks.time-left.days',
  hours: 'tasks.time-left.hours',
  minutes: 'tasks.time-left.minutes',
  none: 'tasks.time-left.none',
} as const satisfies Readonly<Record<TimeLeft['unit'], string>>;

export function selectTimeLeftKey(
  timeLeft: TimeLeft,
): (typeof LABEL_KEY_BY_UNIT)[TimeLeft['unit']] {
  return LABEL_KEY_BY_UNIT[timeLeft.unit];
}
