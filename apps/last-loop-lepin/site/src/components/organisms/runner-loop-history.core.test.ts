import { describe, expect, it } from 'vitest';
import type { LoopPunchDto } from '../../lib/race.types';
import { countValidPunches } from './runner-loop-history.core';

function buildPunch(overrides: Partial<LoopPunchDto> = {}): LoopPunchDto {
  return {
    id: 'punch-1',
    editionSlug: 'lepin-2026',
    runnerSlug: 'alice',
    loopIndex: 1,
    finishedAt: '2026-06-13T04:55:00.000Z',
    correctedAt: null,
    voidedAt: null,
    source: 'admin',
    clientLat: null,
    clientLng: null,
    clientAccuracyM: null,
    distanceFromCenterM: null,
    userAgent: null,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('countValidPunches', () => {
  it('counts nothing for a runner with no punch', () => {
    expect(countValidPunches([])).toBe(0);
  });

  it('counts only punches that were not cancelled', () => {
    expect(
      countValidPunches([
        buildPunch({ id: 'a' }),
        buildPunch({ id: 'b', voidedAt: '2026-06-13T05:10:00.000Z' }),
        buildPunch({ id: 'c' }),
      ]),
    ).toBe(2);
  });
});
