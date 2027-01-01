import { describe, expect, it } from 'vitest';
import {
  listReadPaths,
  selectStaleQueryRoots,
  selectWrittenRootsBehind,
} from './query-read-roots.core';

const TABLE = {
  studies: ['studies', 'mastery'],
  setlists: ['setlists'],
  voting: ['setlists'],
  songs: ['songs'],
  uploads: [],
} as const;

// @FollowsBlueprint test-pure-unit
describe('selectStaleQueryRoots', () => {
  it('names every query root that reads a written root, directly or through a derived read', () => {
    expect(selectStaleQueryRoots(['setlists'], TABLE)).toStrictEqual([
      'studies',
      'setlists',
      'voting',
    ]);
    expect(selectStaleQueryRoots(['mastery'], TABLE)).toStrictEqual(['studies']);
  });

  it('names a query root once, however many written roots it reads', () => {
    expect(selectStaleQueryRoots(['songs', 'setlists'], TABLE)).toStrictEqual([
      'studies',
      'setlists',
      'voting',
      'songs',
    ]);
  });

  it('names no query root for a written root nothing reads, nor for no written root', () => {
    expect(selectStaleQueryRoots(['outreach'], TABLE)).toStrictEqual([]);
    expect(selectStaleQueryRoots([], TABLE)).toStrictEqual([]);
  });

  it('makes everything stale once one written root is all', () => {
    expect(selectStaleQueryRoots(['tasks', 'all'], TABLE)).toBe('all');
  });

  it('reads the application table when no table is passed', () => {
    expect(selectStaleQueryRoots(['mastery'])).toStrictEqual(['mastery', 'studies']);
    expect(selectStaleQueryRoots(['outreach'])).toStrictEqual(['outreach']);
  });

  it('refreshes only the profile, the members list and free slots after a contact or calendar write', () => {
    expect(selectStaleQueryRoots(['me'])).toStrictEqual(['free-slots', 'me', 'members']);
  });
});

describe('the lists a write of another part of the band makes stale', () => {
  it('holds the inspirations after a member write, since a card names its author', () => {
    expect(selectStaleQueryRoots(['members'])).toContain('inspirations');
  });

  it('holds the songs after a fan wish, since a wish can add an idea song', () => {
    expect(selectStaleQueryRoots(['concert-registrations'])).toContain('songs');
  });
});

describe('selectWrittenRootsBehind', () => {
  it('names every API root a query reads', () => {
    expect(selectWrittenRootsBehind('studies', TABLE)).toEqual(
      expect.arrayContaining(['studies', 'mastery']),
    );
    expect(selectWrittenRootsBehind('voting', TABLE)).toContain('setlists');
    expect(selectWrittenRootsBehind('uploads', TABLE)).toStrictEqual([]);
  });

  it('names none for a query it does not know', () => {
    expect(selectWrittenRootsBehind('unknown', TABLE)).toStrictEqual([]);
    expect(selectWrittenRootsBehind(1, TABLE)).toStrictEqual([]);
  });

  it('reads the table of the application by default', () => {
    expect(selectWrittenRootsBehind('audience')).toContain('setlists');
  });
});

describe('listReadPaths', () => {
  it('names the addresses a query root reads, its own first, even for a root nobody wrote down', () => {
    expect(listReadPaths('studies', TABLE)).toStrictEqual(['/api/studies', '/api/mastery']);
    expect(listReadPaths('unknown', TABLE)).toStrictEqual(['/api/unknown']);
    expect(listReadPaths('auth')).toStrictEqual(['/api/auth', '/api/instruments']);
    expect(listReadPaths('free-slots')).toStrictEqual(['/api/free-slots']);
  });
});
