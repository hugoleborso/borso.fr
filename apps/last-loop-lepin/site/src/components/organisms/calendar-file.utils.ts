export interface RaceCalendarEvent {
  readonly uid: string;
  readonly title: string;
  readonly location: string;
  readonly description: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly stampedAt: string;
}

const LINE_BREAK = '\r\n';
const CALENDAR_PRODUCT = '-//Last Loop Lepin//Registration//FR';
const ISO_PUNCTUATION_PATTERN = /[-:]/gu;
const ISO_MILLISECONDS_PATTERN = /\.\d{3}Z$/u;
const TEXT_SPECIAL_CHARACTERS_PATTERN = /([\\;,])/gu;
const NEWLINE_PATTERN = /\r?\n/gu;
const CALENDAR_DATA_URI_PREFIX = 'data:text/calendar;charset=utf-8,';

// @FollowsBlueprint utils-pure-module
export function formatCalendarInstant(isoInstant: string): string {
  return new Date(isoInstant)
    .toISOString()
    .replace(ISO_MILLISECONDS_PATTERN, 'Z')
    .replaceAll(ISO_PUNCTUATION_PATTERN, '');
}

export function escapeCalendarText(text: string): string {
  return text
    .replaceAll(TEXT_SPECIAL_CHARACTERS_PATTERN, '\\$1')
    .replaceAll(NEWLINE_PATTERN, '\\n');
}

export function buildRaceCalendarFile(event: RaceCalendarEvent): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${CALENDAR_PRODUCT}`,
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${formatCalendarInstant(event.stampedAt)}`,
    `DTSTART:${formatCalendarInstant(event.startsAt)}`,
    `DTEND:${formatCalendarInstant(event.endsAt)}`,
    `SUMMARY:${escapeCalendarText(event.title)}`,
    `LOCATION:${escapeCalendarText(event.location)}`,
    `DESCRIPTION:${escapeCalendarText(event.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join(LINE_BREAK);
}

export function buildCalendarDataUri(event: RaceCalendarEvent): string {
  return `${CALENDAR_DATA_URI_PREFIX}${encodeURIComponent(buildRaceCalendarFile(event))}`;
}

export function buildCalendarFileName(editionSlug: string): string {
  return `${editionSlug}.ics`;
}
