import { describe, expect, it } from 'vitest';
import {
  buildCalendarDataUri,
  buildCalendarFileName,
  buildRaceCalendarFile,
  escapeCalendarText,
  formatCalendarInstant,
  type RaceCalendarEvent,
} from './calendar-file.utils';

const EVENT: RaceCalendarEvent = {
  uid: '3L-7K2Q@last-loop-lepin.borso.fr',
  title: 'Last Loop Lépin 2027',
  location: 'Lépin-le-Lac, Savoie',
  description: 'Dossard #17',
  startsAt: '2027-05-01T07:00:00.000Z',
  endsAt: '2027-05-02T19:00:00.000Z',
  stampedAt: '2027-01-18T09:30:15.250Z',
};

// @FollowsBlueprint test-pure-unit
describe('formatCalendarInstant', () => {
  it('writes a UTC instant in the iCalendar basic format', () => {
    expect(formatCalendarInstant('2027-05-01T07:00:00.000Z')).toBe('20270501T070000Z');
    expect(formatCalendarInstant('2027-05-01T09:00:00+02:00')).toBe('20270501T070000Z');
  });
});

describe('escapeCalendarText', () => {
  it('escapes the characters iCalendar reserves and folds line breaks', () => {
    expect(escapeCalendarText('a,b;c\\d\nnext')).toBe('a\\,b\\;c\\\\d\\nnext');
  });
});

describe('buildRaceCalendarFile', () => {
  it('writes one event with CRLF line endings', () => {
    const file = buildRaceCalendarFile(EVENT);
    expect(file.split('\r\n')).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Last Loop Lepin//Registration//FR',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:3L-7K2Q@last-loop-lepin.borso.fr',
      'DTSTAMP:20270118T093015Z',
      'DTSTART:20270501T070000Z',
      'DTEND:20270502T190000Z',
      'SUMMARY:Last Loop Lépin 2027',
      'LOCATION:Lépin-le-Lac\\, Savoie',
      'DESCRIPTION:Dossard #17',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });
});

describe('buildCalendarDataUri', () => {
  it('wraps the file in a calendar data URI the browser downloads', () => {
    const uri = buildCalendarDataUri(EVENT);
    expect(uri.startsWith('data:text/calendar;charset=utf-8,BEGIN%3AVCALENDAR')).toBe(true);
    expect(decodeURIComponent(uri.slice('data:text/calendar;charset=utf-8,'.length))).toBe(
      buildRaceCalendarFile(EVENT),
    );
  });
});

describe('buildCalendarFileName', () => {
  it('names the file after the edition', () => {
    expect(buildCalendarFileName('lepin-2027')).toBe('lepin-2027.ics');
  });
});
