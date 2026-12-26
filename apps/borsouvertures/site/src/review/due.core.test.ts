import { expect, it } from 'vitest';
import { readDueInstant } from './due.core';

const LATE_EVENING = {
  cardId: 'trap:a',
  dueAt: '2026-01-10T23:30:00.000Z',
  stability: 2,
  difficulty: 2,
  lapses: 0,
};

// @FollowsBlueprint test-pure-unit
it('gives the due instant from the calendar day of the device on, and nothing before', () => {
  expect(readDueInstant(LATE_EVENING, '2026-01-09', 0)).toBeNull();
  expect(readDueInstant(LATE_EVENING, '2026-01-10', 0)).toBe(LATE_EVENING.dueAt);
  expect(readDueInstant(LATE_EVENING, '2026-01-10', 60)).toBeNull();
  expect(readDueInstant(LATE_EVENING, '2026-01-12', 60)).toBe(LATE_EVENING.dueAt);
});

it('gives nothing for a card never answered', () => {
  expect(readDueInstant(undefined, '2026-01-10', 0)).toBeNull();
});
