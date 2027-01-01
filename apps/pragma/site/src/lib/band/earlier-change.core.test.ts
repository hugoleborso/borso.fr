import { describe, expect, it } from 'vitest';
import { buildEarlierChange } from './earlier-outbox.test-utils';
import {
  describeEarlierRow,
  type EarlierChange,
  HANDED_OVER,
  isMadeBeforeThisOpening,
  isOutboxEmptied,
  type KnownChanges,
  listNamedKeys,
  readEarlierNotes,
  readEarlierOutbox,
  readHandedOver,
  toRefusedChange,
} from './earlier-change.core';

const NOTHING_KNOWN: KnownChanges = { left: [], doneKeys: new Set() };
const TASK = { collection: 'tasks', key: 'task-1', name: 'Strings' } as const;

function build(over: Partial<EarlierChange> = {}): EarlierChange {
  return { ...buildEarlierChange(), ...over };
}

function listKeys(changes: readonly EarlierChange[]): string[] {
  return changes.map(({ key }) => key);
}

// @FollowsBlueprint test-pure-unit
describe('readEarlierOutbox', () => {
  it('gives the changes of one member in the order they were made, and skips what it cannot read', () => {
    const records = [
      build({ key: 'second', sequence: 2 }),
      { key: 'unreadable' },
      build({ key: 'first', sequence: 1 }),
      build({ key: 'of-ben', memberId: 'ben' }),
      build({ key: 'refused', state: 'refused' }),
      { key: 'broken' },
    ];
    const outbox = readEarlierOutbox(records, 'member-1', NOTHING_KNOWN);
    expect(listKeys(outbox.waiting)).toEqual(['first', 'second']);
    expect(listKeys(outbox.refused)).toEqual(['refused']);
    expect(outbox.done).toEqual([]);
  });

  it('leaves out a change already handed over or already dropped', () => {
    const records = [build({ key: 'done' }), build({ key: 'dropped', state: 'refused' })];
    const outbox = readEarlierOutbox(records, 'member-1', {
      left: [],
      doneKeys: new Set(['done', 'dropped']),
    });
    expect(outbox.waiting).toEqual([]);
    expect(outbox.refused).toEqual([]);
    expect(listKeys(outbox.done)).toEqual(['done', 'dropped']);
  });

  it('never sends by itself a change whose row was changed later, and lets the member send it', () => {
    const left = [build({ key: 'later', sequence: 5 })];
    const outbox = readEarlierOutbox([build()], 'member-1', { ...NOTHING_KNOWN, left });
    expect(outbox.waiting).toEqual([]);
    expect(outbox.refused).toMatchObject([{ key: 'key-1', canSendAgain: true }]);
  });

  it('keeps a refused change once, as it was, though its row was changed later', () => {
    const left = [build({ key: 'later', sequence: 5 })];
    const refused = build({ state: 'refused' });
    const outbox = readEarlierOutbox([refused], 'member-1', { ...NOTHING_KNOWN, left });
    expect(outbox.refused).toEqual([refused]);
  });

  it.each([
    ['that is itself', {}, { sequence: 1 }],
    ['of another member', {}, { memberId: 'ben' }],
    ['of another row', {}, { path: '/api/tasks/task-2' }],
    ['made before', {}, { sequence: 0 }],
    ['on a list', { path: '/api/mastery/defaults/all' }, { path: '/api/mastery/defaults/all' }],
    ['creating a row', { method: 'POST' }, { method: 'POST' }],
  ])('still sends it after a change %s', (_case, over, later) => {
    const left = [build({ sequence: 5, ...later })];
    const outbox = readEarlierOutbox([build(over)], 'member-1', { ...NOTHING_KNOWN, left });
    expect(listKeys(outbox.waiting)).toEqual(['key-1']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readEarlierNotes', () => {
  it('reads the notes of every root and survives a missing or broken one', () => {
    const notes = readEarlierNotes([JSON.stringify([build(), 3]), null, '{']);
    expect(listKeys(notes)).toEqual(['key-1']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readHandedOver', () => {
  it('gives the request of a change handed over, and nothing for a change of the band', () => {
    expect(readHandedOver(HANDED_OVER, build())).toEqual({
      root: 'tasks',
      method: 'PUT',
      path: '/api/tasks/task-1',
      body: '{"title":"Strings"}',
      headers: { 'content-type': 'application/json' },
    });
    expect(readHandedOver('editSong', build())).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('isMadeBeforeThisOpening', () => {
  it('holds for a change nobody awaits here, and for one the earlier version left', () => {
    expect(isMadeBeforeThisOpening('editSong', true)).toBe(false);
    expect(isMadeBeforeThisOpening('editSong', false)).toBe(true);
    expect(isMadeBeforeThisOpening(HANDED_OVER, true)).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isOutboxEmptied', () => {
  it('holds once every change that was stored is removed', () => {
    expect(isOutboxEmptied([true, true], 2)).toBe(true);
    expect(isOutboxEmptied([true, false], 2)).toBe(false);
    expect(isOutboxEmptied([true], 2)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('listNamedKeys', () => {
  it('names what the path says first, then what the body says', () => {
    const body = '{"songId":"song-1","of":["take-1"]}';
    const keys = listNamedKeys(build({ path: '/api/setlists/set-1/entries?at=2', body }));
    expect(keys.slice(2)).toEqual([
      'setlists',
      'set-1',
      'entries',
      'songId',
      'song-1',
      'of',
      'take-1',
    ]);
    expect(listNamedKeys(build({ path: '/api/tasks/a', body: null })).at(-1)).toBe('a');
  });

  it('leaves out the songs a returned song only follows', () => {
    const body = '{"id":"entry-2","precedingIds":["entry-1","break-1"],"songId":"song-2"}';
    const keys = listNamedKeys(build({ path: '/api/setlists/set-1/entries', body }));
    expect(keys).toEqual(expect.arrayContaining(['entry-2', 'song-2']));
    expect(keys).not.toContain('entry-1');
    expect(keys).not.toContain('break-1');
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeEarlierRow', () => {
  it('describes the row the path names, with the fields sent', () => {
    expect(describeEarlierRow(build(), [TASK])).toEqual([
      {
        collection: 'tasks',
        type: 'update',
        key: 'task-1',
        original: {},
        modified: { title: 'Strings' },
        changes: { title: 'Strings' },
      },
    ]);
    const deletion = build({ method: 'DELETE', body: null });
    expect(describeEarlierRow(deletion, [TASK])).toMatchObject([{ type: 'delete', changes: {} }]);
  });

  it.each([
    ['a body that is no object', { body: '3' }],
    ['a body that is no JSON', { body: '{' }],
  ])('sends no field for %s', (_case, over) => {
    const [row] = describeEarlierRow(build(over), [TASK]);
    expect(row?.changes).toEqual({});
  });

  it.each([
    ['a row the phone does not hold', {}, []],
    ['a list, when the phone holds nothing it names', { path: '/api/tasks/order/all' }, []],
    ['another row than the one named', { path: '/api/tasks/task-2' }, [TASK]],
    ['a creation', { method: 'POST' }, [TASK]],
    ['a part of a row', { path: '/api/tasks/task-1/order' }, [TASK]],
  ])('says nothing of %s', (_case, over, things) => {
    expect(describeEarlierRow(build(over), things)).toEqual([]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('toRefusedChange', () => {
  it('keeps what was typed, why it was refused and what it named', () => {
    const refused = build({ state: 'refused', refusedWith: { error: 'taken' }, madeAt: 7 });
    expect(toRefusedChange(refused, [TASK], 20)).toMatchObject({
      key: 'key-1',
      memberId: 'member-1',
      request: HANDED_OVER,
      metadata: { madeAt: 7, things: [TASK], input: { body: '{"title":"Strings"}' } },
      mutations: [{ key: 'task-1' }],
      status: 400,
      body: { error: 'taken' },
      refusedAt: 20,
    });
  });

  it('keeps the mark of a change that may have been applied, which goes again under its own key', () => {
    const setAside = build({ state: 'refused', canSendAgain: true });
    expect(toRefusedChange(setAside, [], 20)).toMatchObject({ status: 500, body: null });
  });
});
