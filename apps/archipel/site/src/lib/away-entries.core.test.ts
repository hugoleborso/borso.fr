import type { Action, ActionRecord, RandomOutcome, ServerEvent } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { listAwayEntries } from './away-entries.core';

function makeRecord(
  action: Action | ServerEvent,
  outcome: RandomOutcome | null = null,
  revision = 3,
): ActionRecord {
  return {
    revision,
    revisionSeen: revision - 1,
    actor: { kind: 'seat', seat: 1 },
    action,
    outcome,
    at: '2026-12-20T10:00:00.000Z',
  };
}

function recordBy(
  actor: ActionRecord['actor'],
  action: Action | ServerEvent,
  revision: number,
): ActionRecord {
  return { ...makeRecord(action, null, revision), actor };
}

// @FollowsBlueprint test-pure-unit
describe('listAwayEntries', () => {
  const clock = { kind: 'clock' } as const;
  const bot = { kind: 'bot', seat: 2 } as const;
  const marc = { kind: 'seat', seat: 1 } as const;
  const lea = { kind: 'seat', seat: 3 } as const;

  it('lists, newest first, what the own seat did and suffered since its last takeover', () => {
    const records: ActionRecord[] = [
      recordBy(marc, { type: 'steal', victim: 2 }, 1),
      recordBy(clock, { type: 'seat-taken-over', seat: 2, reason: 'absent' }, 2),
      recordBy(bot, { type: 'place-road', edge: 4 }, 3),
      recordBy(marc, { type: 'roll' }, 4),
      recordBy(marc, { type: 'steal', victim: 2 }, 5),
      recordBy(lea, { type: 'steal', victim: 1 }, 6),
      recordBy(lea, { type: 'confirm-trade', offer: 1, partner: 2 }, 7),
      recordBy(marc, { type: 'confirm-trade', offer: 2, partner: 3 }, 8),
      recordBy(bot, { type: 'confirm-trade', offer: 3, partner: 1 }, 9),
      recordBy(bot, { type: 'steal', victim: 3 }, 10),
    ];
    const away = listAwayEntries(records, 2);
    expect(away.map((entry) => entry.key)).toEqual([
      'record-10',
      'record-9',
      'record-7',
      'record-5',
      'record-3',
    ]);
    expect(away.at(-1)?.parts[0]).toEqual({ kind: 'icon', concept: 'marker.bot' });
    expect(away[2]?.parts[0]).not.toEqual({ kind: 'icon', concept: 'marker.bot' });
  });

  it('starts after the latest takeover of that seat, and lists nothing without one or for a spectator', () => {
    const records: ActionRecord[] = [
      recordBy(clock, { type: 'seat-taken-over', seat: 2, reason: 'absent' }, 1),
      recordBy(bot, { type: 'place-road', edge: 4 }, 2),
      recordBy(clock, { type: 'seat-taken-over', seat: 1, reason: 'absent' }, 3),
      recordBy(clock, { type: 'seat-resumed', seat: 2 }, 4),
      recordBy(clock, { type: 'seat-taken-over', seat: 2, reason: 'turn-timer' }, 5),
      recordBy(bot, { type: 'end-turn' }, 6),
    ];
    expect(listAwayEntries(records, 2).map((entry) => entry.key)).toEqual(['record-6']);
    expect(listAwayEntries(records.slice(0, 2), 2).map((entry) => entry.key)).toEqual(['record-2']);
    expect(listAwayEntries(records.slice(1, 2), 2)).toEqual([]);
    expect(listAwayEntries(records, null)).toEqual([]);
  });
});

describe('listAwayEntries after another seat', () => {
  it('starts after the own takeover even when another seat is taken over or the own seat is named later', () => {
    const clock = { kind: 'clock' } as const;
    const records: ActionRecord[] = [
      recordBy(clock, { type: 'seat-taken-over', seat: 2, reason: 'absent' }, 1),
      recordBy({ kind: 'bot', seat: 2 }, { type: 'place-road', edge: 4 }, 2),
      recordBy(clock, { type: 'seat-taken-over', seat: 1, reason: 'absent' }, 3),
      recordBy(clock, { type: 'seat-resumed', seat: 2 }, 4),
    ];
    expect(listAwayEntries(records, 2).map((entry) => entry.key)).toEqual(['record-2']);
  });
});
