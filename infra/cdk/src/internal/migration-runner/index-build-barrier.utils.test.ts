import { describe, expect, it } from 'vitest';
import {
  isDropOfPendingBuild,
  readDroppedRelations,
  readIndexBuild,
  selectInFlightIndexBuilds,
} from './index-build-barrier.utils.js';

describe('readIndexBuild', () => {
  it('reads the quoted index and table of a rewritten build', () => {
    expect(
      readIndexBuild(
        'CREATE INDEX ASYNC IF NOT EXISTS "sketch_lane_song_idx" ON "sketch_lane" ("song_id")',
      ),
    ).toStrictEqual({ indexName: 'sketch_lane_song_idx', tableName: 'sketch_lane' });
  });

  it('folds bare names, and drops a schema prefix and ONLY', () => {
    expect(
      readIndexBuild('create unique index async Take_Idx on only Public.Take (song_id)'),
    ).toStrictEqual({ indexName: 'take_idx', tableName: 'take' });
  });

  it.each([
    ['a table', 'CREATE TABLE "song" ("id" uuid)'],
    ['an index in a comment', '-- CREATE INDEX ASYNC x_idx ON x (a)\nSELECT 1'],
  ])('returns null for %s', (_label, statement) => {
    expect(readIndexBuild(statement)).toBeNull();
  });
});

describe('readDroppedRelations', () => {
  it('reads the table a statement drops after its comment', () => {
    expect(
      readDroppedRelations('-- the table is dropped\nDROP TABLE IF EXISTS "sketch_lane";'),
    ).toStrictEqual({ kind: 'table', names: ['sketch_lane'] });
  });

  it('reads every index of a list, unqualified', () => {
    expect(readDroppedRelations('drop index "Odd""Name", app.Second_Idx CASCADE')).toStrictEqual({
      kind: 'index',
      names: ['Odd"Name', 'second_idx'],
    });
  });

  it.each([
    ['a column drop', 'ALTER TABLE song DROP COLUMN notes'],
    ['a drop in a comment', '-- DROP TABLE song\nSELECT 1'],
    ['a drop in a block comment', '/* DROP TABLE song */ SELECT 1'],
  ])('returns null for %s', (_label, statement) => {
    expect(readDroppedRelations(statement)).toBeNull();
  });
});

describe('readDroppedRelations with CONCURRENTLY', () => {
  it('reads the index after CONCURRENTLY and IF EXISTS', () => {
    expect(readDroppedRelations('DROP INDEX CONCURRENTLY IF EXISTS "song_idx"')).toStrictEqual({
      kind: 'index',
      names: ['song_idx'],
    });
  });
});

describe('selectInFlightIndexBuilds', () => {
  const job = {
    job_id: 'job-a',
    status: 'processing',
    job_type: 'INDEX_BUILD',
    object_name: 'pr_436.sketch_lane_composition_idx',
  };

  it('keeps a submitted or processing build of the schema and names its index', () => {
    expect(
      selectInFlightIndexBuilds([job, { ...job, job_id: 'job-b', status: 'submitted' }], 'pr_436'),
    ).toStrictEqual([
      { jobId: 'job-a', indexName: 'sketch_lane_composition_idx' },
      { jobId: 'job-b', indexName: 'sketch_lane_composition_idx' },
    ]);
  });

  it.each([
    ['a finished build', { ...job, status: 'completed' }],
    ['a failed build', { ...job, status: 'failed' }],
    ['a drop job of the schema', { ...job, job_type: 'DROP' }],
    ['a build that names no object', { ...job, object_name: null }],
    ['a build of another schema', { ...job, object_name: 'prod.sketch_lane_composition_idx' }],
    ['a build of a schema the name only starts with', { ...job, object_name: 'pr_4360.x_idx' }],
  ])('leaves out %s', (_label, row) => {
    expect(selectInFlightIndexBuilds([row], 'pr_436')).toStrictEqual([]);
  });
});

describe('isDropOfPendingBuild', () => {
  const unsettled = [
    'CREATE TABLE IF NOT EXISTS "sketch_lane" ("id" uuid)',
    'CREATE INDEX ASYNC IF NOT EXISTS "sketch_lane_song_idx" ON "sketch_lane" ("song_id")',
  ];

  it.each([
    ['the table of a pending build', 'DROP TABLE IF EXISTS "sketch_lane"'],
    ['a pending index', 'DROP INDEX "sketch_lane_song_idx"'],
  ])('is true for a drop of %s', (_label, statement) => {
    expect(isDropOfPendingBuild(statement, unsettled)).toBe(true);
  });

  it.each([
    ['another table', 'DROP TABLE IF EXISTS "study"'],
    ['an index named like the pending table', 'DROP INDEX "sketch_lane"'],
    ['a table named like the pending index', 'DROP TABLE "sketch_lane_song_idx"'],
    ['a statement that drops nothing', 'DELETE FROM "sketch_lane"'],
  ])('is false for %s', (_label, statement) => {
    expect(isDropOfPendingBuild(statement, unsettled)).toBe(false);
  });
});
