import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  narrowPassageSource,
  passageKeySchema,
  recordPassageInputSchema,
  stationPassagesTable,
} from './passage.schema';

const KEY = { editionSlug: 'lepin-2027', runnerSlug: 'camille', loopIndex: 3, stationId: 'col' };

// @FollowsBlueprint test-pure-unit
describe('stationPassagesTable', () => {
  it('holds one passage per runner, loop and station in its primary key', () => {
    const [primaryKey] = getTableConfig(stationPassagesTable).primaryKeys;
    expect(primaryKey?.columns.map((column) => column.name)).toEqual([
      'edition_slug',
      'runner_slug',
      'loop_index',
      'station_id',
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('passageKeySchema', () => {
  it('names a runner, a loop counted from one and a station id', () => {
    expect(passageKeySchema.safeParse(KEY).success).toBe(true);
    expect(passageKeySchema.safeParse({ ...KEY, loopIndex: 0 }).success).toBe(false);
    expect(passageKeySchema.safeParse({ ...KEY, stationId: 'Le col' }).success).toBe(false);
    expect(passageKeySchema.safeParse({ ...KEY, stationId: '' }).success).toBe(false);
    expect(passageKeySchema.safeParse({ ...KEY, stationId: 'c'.repeat(41) }).success).toBe(false);
  });

  it('refuses a loop the integer column cannot hold', () => {
    expect(passageKeySchema.safeParse({ ...KEY, loopIndex: 2_147_483_647 }).success).toBe(true);
    expect(passageKeySchema.safeParse({ ...KEY, loopIndex: 2_147_483_648 }).success).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('recordPassageInputSchema', () => {
  it('takes an optional passage time carrying its offset', () => {
    expect(recordPassageInputSchema.safeParse(KEY).success).toBe(true);
    expect(
      recordPassageInputSchema.safeParse({ ...KEY, passedAt: '2027-05-01T10:05:00+02:00' }).success,
    ).toBe(true);
    expect(recordPassageInputSchema.safeParse({ ...KEY, passedAt: '2027-05-01' }).success).toBe(
      false,
    );
  });
});

// @FollowsBlueprint test-pure-unit
describe('narrowPassageSource', () => {
  it('keeps a known source and reads an unknown one as admin', () => {
    expect(narrowPassageSource('qr')).toBe('qr');
    expect(narrowPassageSource('carrier-pigeon')).toBe('admin');
  });
});
