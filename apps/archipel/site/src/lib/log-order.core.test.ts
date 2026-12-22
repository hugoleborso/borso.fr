import type { Action, ActionRecord } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { projectLog, selectLiveRefusal, selectLogBarEntry } from './log-order.core';

function makeRecord(action: Action, revision: number): ActionRecord {
  return {
    revision,
    revisionSeen: revision - 1,
    actor: { kind: 'seat', seat: 1 },
    action,
    outcome: null,
    at: '2026-12-20T10:00:00.000Z',
  };
}

// @FollowsBlueprint test-pure-unit
describe('projectLog', () => {
  it('puts a refusal above the record it followed and below every later record', () => {
    const log = projectLog(
      [
        makeRecord({ type: 'roll' }, 1),
        makeRecord({ type: 'end-turn' }, 2),
        makeRecord({ type: 'roll' }, 3),
      ],
      [
        { id: 5, seat: 0, refusal: 'spot-taken', spot: null, revision: 2 },
        { id: 4, seat: 0, refusal: 'not-your-turn', spot: null, revision: 2 },
        { id: 3, seat: 0, refusal: 'not-your-turn', spot: null, revision: 3 },
      ],
    );
    expect(log.map((entry) => entry.key)).toEqual([
      'refusal-3',
      'record-3',
      'refusal-5',
      'refusal-4',
      'record-2',
      'record-1',
    ]);
  });
});

describe('selectLiveRefusal', () => {
  const latest = { id: 7, seat: 0, refusal: 'spot-taken', spot: null, revision: 12 } as const;
  const older = { ...latest, id: 6 };

  it('keeps the newest refusal live while the game holds the revision it came back with', () => {
    expect(selectLiveRefusal([latest, older], 12, 6)).toBe(latest);
  });

  it('clears it at the next event of the game', () => {
    expect(selectLiveRefusal([latest, older], 13, 6)).toBeNull();
  });

  it('clears it once its time has run out', () => {
    expect(selectLiveRefusal([latest, older], 12, 7)).toBeNull();
  });

  it('has nothing to show before any refusal', () => {
    expect(selectLiveRefusal([], 12, 0)).toBeNull();
  });
});

describe('selectLogBarEntry', () => {
  const records = [makeRecord({ type: 'roll' }, 1), makeRecord({ type: 'end-turn' }, 2)];
  const refused = { id: 1, seat: 0, refusal: 'spot-taken', spot: null, revision: 2 } as const;
  const log = projectLog(records, [refused]);

  it('shows the live refusal on the bar', () => {
    expect(selectLogBarEntry(log, refused)?.key).toBe('refusal-1');
  });

  it('moves the bar on to the newest record once the refusal is no longer live', () => {
    expect(selectLogBarEntry(log, null)?.key).toBe('record-2');
  });

  it('shows nothing on an empty log', () => {
    expect(selectLogBarEntry(projectLog([], [refused]), null)).toBeNull();
  });
});
