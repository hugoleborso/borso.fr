export const SLUG_CHARACTERS_PATTERN = /^[a-z0-9-]+$/;

export const MINIMUM_EDITION_SLUG_LENGTH = 3;
export const MAXIMUM_EDITION_SLUG_LENGTH = 64;
export const MAXIMUM_EDITION_NAME_LENGTH = 120;

export const MINIMUM_INTERVAL_MINUTES = 1;
export const MAXIMUM_INTERVAL_MINUTES = 240;
export const DEFAULT_INTERVAL_MINUTES = 60;

export const EDITION_ALREADY_STARTED_REASON = 'edition-already-started' as const;
export const EDITION_ENDS_BEFORE_START_REASON = 'ends-before-start' as const;

export function isEditionScheduleOrdered(startsAt: Date, endsAt: Date): boolean {
  return startsAt.getTime() < endsAt.getTime();
}
