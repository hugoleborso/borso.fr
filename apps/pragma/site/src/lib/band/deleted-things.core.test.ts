import type { BandCollectionName } from '@domain/read-group.core';
import { describe, expect, it } from 'vitest';
import type { RowPresence } from './band-lists.core';
import { selectDeletedThing } from './deleted-things.core';
import { HANDED_OVER } from './earlier-change.core';
import type { ChangedThing, KeptMutation, RefusedChange } from './refused-changes.core';
import { buildRefusedChange, CHANGE_METADATA } from './refused-changes.test-utils';

function name(collection: BandCollectionName, key: string): ChangedThing {
  return { collection, key, name: key };
}

function refuse(
  things: readonly ChangedThing[],
  mutation: Pick<KeptMutation, 'type' | 'changes'> | null,
  over: Partial<RefusedChange> = {},
): RefusedChange {
  const [subject] = things;
  const isAboutRow = mutation !== null && subject !== undefined;
  return buildRefusedChange({
    metadata: { ...CHANGE_METADATA, things: [...things] },
    mutations: isAboutRow ? [{ ...subject, original: {}, modified: {}, ...mutation }] : [],
    ...over,
  });
}

function select(
  refused: RefusedChange,
  gone: readonly string[],
  presence: RowPresence = 'gone',
  others: readonly RefusedChange[] = [],
): string | undefined {
  const find = ({ key }: ChangedThing) => (gone.includes(key) ? presence : 'held');
  return selectDeletedThing(refused, [refused, ...others], find)?.key;
}

const CLIP = [
  name('sketchClips', 'clip'),
  name('sketchLanes', 'lane'),
  name('compositions', 'sketch'),
];
const ENTRY = [name('setlistEntries', 'entry'), name('setlists', 'setlist'), name('songs', 'song')];
const COMMENT = [name('takeComments', 'comment'), name('takes', 'take'), name('songs', 'song')];
const EDIT = { type: 'update', changes: { notes: 'slow' } } as const;

// @FollowsBlueprint test-pure-unit
describe('selectDeletedThing', () => {
  it('finds nothing while the thing is there, whatever the refusal says', () => {
    expect(select(refuse(ENTRY, EDIT, { status: 404 }), [])).toBeUndefined();
  });

  it.each([
    [
      'the lane of a moved clip',
      CLIP,
      { type: 'update', changes: { laneId: 'lane' } },
      ['lane'],
      'lane',
    ],
    ['the lane, once its clips left with it', CLIP, EDIT, ['clip', 'lane'], 'lane'],
    ['the song, once its setlist entries left with it', ENTRY, EDIT, ['entry', 'song'], 'song'],
    ['the entry alone', ENTRY, EDIT, ['entry'], 'entry'],
    [
      'the take of a new comment',
      COMMENT,
      { type: 'insert', changes: { takeId: 'take' } },
      ['comment', 'take'],
      'take',
    ],
    [
      'the song of a commented take',
      COMMENT,
      { type: 'insert', changes: { takeId: 'take' } },
      ['comment', 'take', 'song'],
      'song',
    ],
    [
      'the thing the member wanted to delete',
      ENTRY,
      { type: 'delete', changes: {} },
      ['entry'],
      'entry',
    ],
  ] as const)('names %s', (_case, things, mutation, gone, expected) => {
    expect(select(refuse(things, mutation), gone)).toBe(expected);
  });

  it('leaves alone a change of a thing that is still there and only points at a deleted one', () => {
    const task = [name('tasks', 'task'), name('songs', 'song')];
    expect(select(refuse(task, EDIT), ['song'])).toBeUndefined();
  });

  it('never says that a thing the server refused to create was deleted', () => {
    const creation = refuse([name('songs', 'song')], { type: 'insert', changes: { id: 'song' } });
    const entry = refuse(ENTRY, { type: 'insert', changes: { id: 'entry', songId: 'song' } });
    expect(select(creation, ['song'])).toBeUndefined();
    expect(select(entry, ['entry', 'song'], 'gone', [creation])).toBeUndefined();
  });

  it('believes a list of one concert only when the server says that the row is gone', () => {
    const friend = [name('registrations', 'friend')];
    const deletion = { type: 'delete', changes: {} } as const;
    const outOfView = 'out-of-view';
    expect(select(refuse(friend, deletion, { status: 404 }), ['friend'], outOfView)).toBe('friend');
    expect(select(refuse(friend, deletion), ['friend'], outOfView)).toBeUndefined();
    expect(select(refuse(friend, deletion), ['friend'], 'unknown')).toBeUndefined();
  });

  it('reads a change with no row of its own by the row it is about, and an earlier one by all it names', () => {
    const things = [name('sessions', 'concert'), name('sessions', 'prepared')];
    expect(select(refuse(things, null), ['concert'])).toBe('concert');
    expect(select(refuse(things, null), ['prepared'])).toBeUndefined();
    const earlier = refuse(things, null, { request: HANDED_OVER });
    expect(select(earlier, ['prepared'])).toBe('prepared');
    const earlierWithRow = refuse(things, EDIT, { request: HANDED_OVER });
    expect(select(earlierWithRow, ['prepared'])).toBeUndefined();
  });
});
