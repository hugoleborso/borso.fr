import { describe, expect, it } from 'vitest';
import {
  buildConcertCalendarUrl,
  buildGoogleCalendarUrl,
  buildVenueMapUrl,
  formatTicketDate,
  PRIZE_ICON_GLYPH,
  selectTicketLayout,
} from './concert-ticket.core';

// @FollowsBlueprint test-pure-unit
describe('the concert ticket', () => {
  it('reads the day, the month, the weekday and the hour in Paris', () => {
    expect(formatTicketDate('2026-12-17T19:00:00.000Z', 'fr')).toStrictEqual({
      day: '17',
      month: 'décembre',
      weekday: 'jeudi',
      hour: '20 h',
      shortDate: '17 déc.',
    });
    expect(formatTicketDate('2026-12-17T23:30:00.000Z', 'en')).toStrictEqual({
      day: '18',
      month: 'December',
      weekday: 'Friday',
      hour: '12:30 AM',
      shortDate: 'Dec 18',
    });
  });

  it('writes the hour in French as the mockups do, with no leading zero', () => {
    expect(formatTicketDate('2026-12-17T07:00:00.000Z', 'fr').hour).toBe('8 h');
    expect(formatTicketDate('2026-12-17T08:30:00.000Z', 'fr-FR').hour).toBe('9 h 30');
    expect(formatTicketDate('2026-12-17T20:05:00.000Z', 'fr').hour).toBe('21 h 05');
    expect(formatTicketDate('2026-12-17T23:00:00.000Z', 'fr').hour).toBe('0 h');
  });

  it('writes the hour in other languages as their locale does', () => {
    expect(formatTicketDate('2026-12-17T19:00:00.000Z', 'en').hour).toBe('8 PM');
  });

  it('opens a map search for the venue as typed', () => {
    expect(buildVenueMapUrl('Punk Paradise')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Punk+Paradise',
    );
    expect(buildVenueMapUrl('Bar & Co, Paris')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Bar+%26+Co%2C+Paris',
    );
  });

  it('puts the poster on top when there is one, and the date otherwise', () => {
    expect(selectTicketLayout('https://cdn/poster.png')).toBe('poster');
    expect(selectTicketLayout(null)).toBe('date');
  });

  it('draws each prize with its own glyph, the beer as a pint', () => {
    expect(PRIZE_ICON_GLYPH).toStrictEqual({
      beer: 'pint',
      gift: 'gift',
      ticket: 'ticket',
      shirt: 'shirt',
    });
  });

  it('points the calendar file at the API, on its own origin in a preview and on the site in production', () => {
    expect(buildConcertCalendarUrl('https://api.example.test', 'a/b')).toBe(
      'https://api.example.test/api/concert-registrations/concerts/a%2Fb/calendar',
    );
    expect(buildConcertCalendarUrl('', 'abc')).toBe(
      '/api/concert-registrations/concerts/abc/calendar',
    );
  });

  it('prefills a Google Calendar event with the summary, the two-hour slot in UTC, the venue and the message', () => {
    const url = new URL(
      buildGoogleCalendarUrl({
        date: '2026-12-20T19:30:00.000Z',
        venue: 'Le Pop In',
        message: 'Entrée libre',
      }),
    );
    expect(`${url.origin}${url.pathname}`).toBe('https://calendar.google.com/calendar/render');
    expect(Object.fromEntries(url.searchParams)).toStrictEqual({
      action: 'TEMPLATE',
      text: 'pragma · Le Pop In',
      dates: '20261220T193000Z/20261220T213000Z',
      location: 'Le Pop In',
      details: 'Entrée libre',
    });
  });

  it('leaves the location and the details out of the Google Calendar event when the concert has none', () => {
    const url = new URL(
      buildGoogleCalendarUrl({ date: '2026-12-20T19:30:00.000Z', venue: null, message: null }),
    );
    expect(Object.fromEntries(url.searchParams)).toStrictEqual({
      action: 'TEMPLATE',
      text: 'pragma',
      dates: '20261220T193000Z/20261220T213000Z',
    });
  });
});
