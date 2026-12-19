export const CONCERT_CALENDAR_EVENT_HOURS = 2;

const BAND_NAME = 'pragma';
const MILLISECONDS_PER_HOUR = 3_600_000;

// @FollowsBlueprint core-decision
export function describeConcertSummary(venue: string | null): string {
  return venue === null ? BAND_NAME : `${BAND_NAME} · ${venue}`;
}

export function computeConcertEnd(start: Date): Date {
  return new Date(start.getTime() + CONCERT_CALENDAR_EVENT_HOURS * MILLISECONDS_PER_HOUR);
}
