import { describe, expect, it } from 'vitest';
import { UNPLACED_GEAR } from '@domain/stage-plot.core';
import type { BandRow } from '../band/band-lists.setup';
import { buildGearCopies, selectCopySource, selectNextGearPosition } from './gear-items.utils';

type GearItem = BandRow<'gearItems'>;

function item(id: string, sessionId: string, over: Partial<GearItem> = {}): GearItem {
  const holding = { status: 'to_find', memberId: null } as const;
  return { ...UNPLACED_GEAR, id, sessionId, label: id, position: 0, ...holding, ...over };
}

function session(id: string, date: string, kind = 'concert'): BandRow<'sessions'> {
  return {
    id,
    kind,
    date,
    venue: `Venue of ${id}`,
    capacity: null,
    preparedConcertId: null,
    friendsCountPerMember: null,
  };
}

const NEXT = session('next', '2026-12-20T20:00:00.000Z');
const LAST = session('last', '2026-11-20T20:00:00.000Z');
const FIXED = { stageObject: 'stage-lights' } as const;

// @FollowsBlueprint test-pure-unit
describe('selectCopySource', () => {
  it('names the latest earlier concert that holds gear of the band', () => {
    const sessions = [
      NEXT,
      session('older', '2026-10-20T20:00:00.000Z'),
      LAST,
      session('rehearsal', '2026-12-01T20:00:00.000Z', 'practice'),
      session('stage-only', '2026-12-10T20:00:00.000Z'),
    ];
    const gear = [
      item('a', 'older'),
      item('b', 'last'),
      item('c', 'last'),
      item('d', 'rehearsal'),
      item('e', 'stage-only', FIXED),
    ];
    expect(selectCopySource(sessions, gear, NEXT)).toEqual({
      sessionId: 'last',
      venue: 'Venue of last',
      date: LAST.date,
      itemCount: 2,
    });
  });

  it('names none when no earlier concert holds any', () => {
    expect(selectCopySource([NEXT, LAST], [item('a', 'next')], NEXT)).toBeNull();
  });
});

describe('selectNextGearPosition', () => {
  it('follows the last item of that concert alone', () => {
    const gear = [item('a', 'next', { position: 3 }), item('b', 'last', { position: 8 })];
    expect(selectNextGearPosition(gear, 'next')).toBe(4);
    expect(selectNextGearPosition(gear, 'none')).toBe(0);
  });
});

describe('buildGearCopies', () => {
  it('copies the gear of the band in order, and frees what a departed member held', () => {
    const gear = [
      item('b', 'last', { position: 2, status: 'have', memberId: 'gone', isInstalled: true }),
      item('a', 'last', { position: 1, status: 'have', memberId: 'ada', model: 'SM58' }),
      item('lights', 'last', { ...FIXED, position: 0 }),
      item('other', 'next'),
    ];
    const target = { fromSessionId: 'last', sessionId: 'next', memberIds: new Set(['ada']) };
    const copies = buildGearCopies(gear, target);
    expect(copies.map(({ itemId }) => itemId)).toEqual(['a', 'b']);
    expect(copies.map(({ copy }) => copy)).toEqual([
      item(expect.any(String), 'next', {
        label: 'a',
        status: 'have',
        memberId: 'ada',
        model: 'SM58',
      }),
      item(expect.any(String), 'next', { label: 'b', position: 1 }),
    ]);
  });
});
