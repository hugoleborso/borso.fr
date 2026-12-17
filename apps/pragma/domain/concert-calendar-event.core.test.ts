import { describe, expect, it } from 'vitest';
import { computeConcertEnd, describeConcertSummary } from './concert-calendar-event.core';

describe('describeConcertSummary', () => {
  it('names the band and the venue when the venue is known', () => {
    expect(describeConcertSummary('Le Pop In')).toBe('pragma · Le Pop In');
  });

  it('names the band alone when the venue is unknown', () => {
    expect(describeConcertSummary(null)).toBe('pragma');
  });
});

describe('computeConcertEnd', () => {
  it('ends the concert two hours after it starts, since sessions store no end', () => {
    expect(computeConcertEnd(new Date('2026-12-20T19:30:00.000Z')).toISOString()).toBe(
      '2026-12-20T21:30:00.000Z',
    );
  });
});
