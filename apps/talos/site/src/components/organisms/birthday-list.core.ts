import type { ChipTone } from '../atoms/chip.variants';

export type BirthdayDayKey =
  | 'relations.birthday.today'
  | 'relations.birthday.tomorrow'
  | 'relations.birthday.in-days';

const TOMORROW = 1;
const SOON_DAYS = 3;

// @FollowsBlueprint core-view-intent
export function selectBirthdayDayKey(daysUntil: number): BirthdayDayKey {
  if (daysUntil <= 0) return 'relations.birthday.today';
  if (daysUntil === TOMORROW) return 'relations.birthday.tomorrow';
  return 'relations.birthday.in-days';
}

export function selectBirthdayTone(daysUntil: number): ChipTone {
  if (daysUntil <= 0) return 'bronze';
  return daysUntil <= SOON_DAYS ? 'warning' : 'neutral';
}
