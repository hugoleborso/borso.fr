import { type CalendarDay, countDaysBetween } from '@domain/calendar-day.core';

const FIRST_DAY: CalendarDay = '1970-01-01';

export function selectForDay<Item>(choices: readonly Item[], today: CalendarDay): Item {
  const position = countDaysBetween(FIRST_DAY, today) % choices.length;
  const choice = choices[position];
  if (choice === undefined) throw new RangeError('expected at least one choice for the day');
  return choice;
}

// @FollowsBlueprint domain-shared-selection
export function selectSeveralForDay<Item>(
  choices: readonly Item[],
  count: number,
  today: CalendarDay,
): Item[] {
  const position = countDaysBetween(FIRST_DAY, today) % choices.length;
  return [...choices.slice(position), ...choices.slice(0, position)].slice(0, count);
}
