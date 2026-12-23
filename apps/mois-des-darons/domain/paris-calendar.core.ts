export type CalendarDay = string;

const MILLISECONDS_PER_DAY = 86_400_000;
const ISO_DAY_LENGTH = 'YYYY-MM-DD'.length;
const DAYS_PER_WEEK = 7;
const DAYS_FROM_MONDAY_TO_SUNDAY = 6;

const parisDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function formatUtcDay(utcMidnight: number): CalendarDay {
  return new Date(utcMidnight).toISOString().slice(0, ISO_DAY_LENGTH);
}

// @FollowsBlueprint helper-module
export function selectParisDay(instant: Date): CalendarDay {
  return parisDayFormat.format(instant);
}

export function selectMondayOfWeek(day: CalendarDay): CalendarDay {
  const midnight = new Date(`${day}T00:00:00Z`);
  const daysSinceMonday = (midnight.getUTCDay() + DAYS_FROM_MONDAY_TO_SUNDAY) % DAYS_PER_WEEK;
  return formatUtcDay(midnight.getTime() - daysSinceMonday * MILLISECONDS_PER_DAY);
}

export function selectNextDay(day: CalendarDay): CalendarDay {
  return formatUtcDay(new Date(`${day}T00:00:00Z`).getTime() + MILLISECONDS_PER_DAY);
}

export function listDaysThrough(
  firstDay: CalendarDay,
  lastDay: CalendarDay,
): readonly CalendarDay[] {
  const days: CalendarDay[] = [];
  for (let day = firstDay; day <= lastDay; day = selectNextDay(day)) days.push(day);
  return days;
}
