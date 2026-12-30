import { describe, expect, it } from 'vitest';
import { isUnrecordedOutgoingRequest } from './error-reporting.core';

describe('isUnrecordedOutgoingRequest', () => {
  it.each([
    'https://api.deezer.com/search?q=song',
    'https://accounts.spotify.com/api/token',
    'https://api.spotify.com/v1/search',
  ])('records a call to a fixed service the API names itself: %s', (url) => {
    expect(isUnrecordedOutgoingRequest(url)).toBe(false);
  });

  it('never records a calendar feed, whose path is the member secret', () => {
    expect(
      isUnrecordedOutgoingRequest(
        'https://calendar.google.com/calendar/ical/member%40example.com/private-0123abcd/basic.ics',
      ),
    ).toBe(true);
  });

  it('never records a host that only ends like a recorded one', () => {
    expect(isUnrecordedOutgoingRequest('https://evil-api.deezer.com.example.net/x')).toBe(true);
  });

  it('never records an address it cannot read', () => {
    expect(isUnrecordedOutgoingRequest('not a url')).toBe(true);
  });
});
