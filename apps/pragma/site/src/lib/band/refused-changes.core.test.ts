import type { BandCollectionName } from '@domain/read-group.core';
import { describe, expect, it, vi } from 'vitest';
import {
  isRowOf,
  type BandDescription,
  describeMutations,
  describeNewChange,
  forgetWhatWasSeen,
  nameWhatAuthorSaw,
  nameWhatIsSeenNow,
  type KeptMutation,
  listThings,
  nameSubject,
  nameThing,
  readChangeMetadata,
  readRefusedChanges,
  type RefusedChange,
  selectAnsweredFields,
  selectCarriedChanges,
  selectReplacedRefusals,
} from './refused-changes.core';

const METADATA = {
  memberId: 'anna',
  madeAt: 10,
  serverErrors: 0,
  tries: 0,
  isOverdueReported: false,
  things: [],
};

const RENAMING: KeptMutation = {
  collection: 'songs',
  type: 'update',
  key: 'song-1',
  original: { id: 'song-1', title: 'Creep' },
  modified: { id: 'song-1', title: 'Karma' },
  changes: { title: 'Karma' },
};

function buildRefusal(over: Partial<RefusedChange> = {}): RefusedChange {
  return {
    key: 'key-1',
    memberId: 'anna',
    request: 'renameSong',
    metadata: METADATA,
    mutations: [RENAMING],
    status: 409,
    body: null,
    refusedAt: 20,
    ...over,
  };
}

// @FollowsBlueprint test-pure-unit
describe('readChangeMetadata', () => {
  it('reads what the library saved with the change', () => {
    expect(readChangeMetadata({ ...METADATA, input: ['a'] })).toEqual({
      ...METADATA,
      input: ['a'],
    });
    expect(() => readChangeMetadata({})).toThrow();
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeNewChange', () => {
  it('starts with no try, no alert raised and no thing it depends on', () => {
    expect(describeNewChange('anna', 10, ['a'])).toEqual({ ...METADATA, input: ['a'] });
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeMutations', () => {
  it('keeps the row and its changed fields, without the collection itself', () => {
    const { collection, ...mutation } = RENAMING;
    expect(describeMutations([{ ...mutation, collection: { id: collection } }])).toEqual([
      RENAMING,
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readRefusedChanges', () => {
  it('reads those of one member and skips what it cannot read', () => {
    const own = buildRefusal();
    const changes = [own, buildRefusal({ memberId: 'ben' }), { key: 'broken' }];
    expect(readRefusedChanges(changes, 'anna')).toEqual([own]);
  });
});

const ROWS: Partial<Record<BandCollectionName, Record<string, object>>> = {
  takes: { 'take-1': { songId: 'song-1', sessionId: null, memberId: 'anna' } },
  songs: { 'song-1': { title: 'Creep', twinId: 'song-1' } },
};

const DESCRIPTIONS: Partial<Record<BandCollectionName, ReturnType<BandDescription['describe']>>> = {
  takeComments: { links: { takeId: 'takes' }, nameField: null, namedBy: 'takeId' },
  takes: {
    links: { songId: 'songs', sessionId: 'sessions', memberId: undefined },
    nameField: null,
    namedBy: 'songId',
  },
  songs: { links: { twinId: 'songs' }, nameField: 'title', namedBy: null },
};

const BAND: BandDescription = {
  findRow: (collection, key) => ROWS[collection]?.[key],
  describe: (collection) =>
    DESCRIPTIONS[collection] ?? { links: {}, nameField: 'name', namedBy: null },
};

// @FollowsBlueprint test-pure-unit
describe('listThings', () => {
  it('follows the links in turn, from a comment to its take and to the song of that take', () => {
    const row = { takeId: 'take-1', body: 'too fast' };
    expect(listThings({ collection: 'takeComments', key: 'comment-1', row }, BAND)).toEqual([
      { collection: 'takeComments', key: 'comment-1', name: 'Creep' },
      { collection: 'takes', key: 'take-1', name: 'Creep' },
      { collection: 'songs', key: 'song-1', name: 'Creep' },
    ]);
  });

  it('names a thing it no longer finds by its key alone, and follows no link from it', () => {
    const row = { takeId: 'gone' };
    expect(listThings({ collection: 'takeComments', key: 'c', row }, BAND)).toEqual([
      { collection: 'takeComments', key: 'c', name: null },
      { collection: 'takes', key: 'gone', name: null },
    ]);
  });

  it('names a thing after the one link that names it, whatever else it links to', () => {
    const links = { sessionId: 'sessions', songId: 'songs' } as const;
    const entryDescription = { links, nameField: null, namedBy: 'songId' };
    const band: BandDescription = {
      ...BAND,
      describe: (collection) =>
        collection === 'setlistEntries' ? entryDescription : BAND.describe(collection),
    };
    const row = { sessionId: 'session-1', songId: 'song-1' };
    expect(nameThing({ collection: 'setlistEntries', key: 'entry-1', row }, band)).toBe('Creep');
  });

  it('leaves the name empty when nothing says which thing names it', () => {
    const band = { ...BAND, describe: () => ({ links: {}, nameField: null, namedBy: null }) };
    expect(nameThing({ collection: 'streaks', key: 'only', row: {} }, band)).toBeNull();
    const broken = { ...band, describe: () => ({ links: {}, nameField: null, namedBy: 'songId' }) };
    const thing = { collection: 'takes', key: 't', row: { songId: 'song-1' } } as const;
    expect(nameThing(thing, broken)).toBeNull();
    expect(nameThing({ ...thing, row: { songId: null } }, BAND)).toBeNull();
  });

  it('leaves the name empty when the field holds no text', () => {
    expect(listThings({ collection: 'songs', key: 's', row: { title: 3 } }, BAND)).toEqual([
      { collection: 'songs', key: 's', name: null },
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectReplacedRefusals', () => {
  const accepted = { memberId: 'anna', madeAt: 10, subject: RENAMING };

  it('drops the refusal once the same fields of the same thing were changed with success', () => {
    const refusal = buildRefusal();
    expect(selectReplacedRefusals([refusal], accepted)).toEqual([refusal]);
  });

  it.each<[string, Partial<RefusedChange>]>([
    ['of another member', { memberId: 'ben' }],
    ['made later', { metadata: { ...METADATA, madeAt: 11 } }],
    ['on another thing', { mutations: [{ ...RENAMING, key: 'song-2' }] }],
    ['in another collection', { mutations: [{ ...RENAMING, collection: 'bars' }] }],
    ['of another kind', { mutations: [{ ...RENAMING, type: 'delete' }] }],
    [
      'with a field the success did not send',
      {
        mutations: [{ ...RENAMING, changes: { title: 'Karma', notes: 'slow' } }],
      },
    ],
    ['with no thing', { mutations: [] }],
  ])('keeps a refusal %s', (_case, over) => {
    expect(selectReplacedRefusals([buildRefusal(over)], accepted)).toEqual([]);
  });

  it('drops every refusal that depended on a thing the member then deleted', () => {
    const things = [{ collection: 'songs' as const, key: 'song-1', name: 'Creep' }];
    const refusal = buildRefusal({ mutations: [], metadata: { ...METADATA, things } });
    const subject = { ...RENAMING, type: 'delete' as const };
    expect(selectReplacedRefusals([refusal, buildRefusal()], { ...accepted, subject })).toEqual([
      refusal,
    ]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectAnsweredFields', () => {
  const row = { id: 'song-1', title: 'Creep' };
  const ofSong = { keyOf: ({ id }: { readonly id: string }) => id, key: row.id };

  it('takes the fields of the row the server answered, whether alone or under a name', () => {
    const answered = { id: 'song-1', title: 'Karma', secret: 'unknown field' };
    const fields = { id: 'song-1', title: 'Karma' };
    expect(selectAnsweredFields(answered, row, ofSong)).toEqual(fields);
    expect(selectAnsweredFields({ count: 2, song: answered }, row, ofSong)).toEqual(fields);
    const listed = { songs: [{ id: 'song-2', title: 'Other' }, answered] };
    expect(selectAnsweredFields(listed, row, ofSong)).toEqual(fields);
  });

  it.each([null, undefined, 'text', { song: null }, { song: { id: 'song-2', title: 'Other' } }])(
    'takes nothing from an answer that holds no such row: %j',
    (body) => {
      expect(selectAnsweredFields(body, row, ofSong)).toEqual({});
    },
  );
});

// @FollowsBlueprint test-pure-unit
describe('isRowOf', () => {
  it('takes an object with no field for no row', () => {
    expect(isRowOf({ id: 'song-1' })).toBe(true);
    expect(isRowOf({})).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('nameSubject', () => {
  it('names the row of the change and leaves what it depends on', () => {
    const things = listThings(
      { collection: 'takes', key: 'take-1', row: { songId: 'song-1' } },
      BAND,
    );
    expect(nameSubject(things, 'Karma').map(({ name }) => name)).toEqual(['Karma', 'Creep']);
  });
});

describe('selectCarriedChanges', () => {
  const carried = { id: 'song-3', title: 'Zombie' };
  const insert = {
    collection: 'songs' as const,
    type: 'insert' as const,
    key: 'song-3',
    original: {},
    modified: carried,
    changes: carried,
  };
  const kept = [insert];
  const redraw = (key: string, collection: string) => ({
    type: 'insert',
    key,
    original: {},
    modified: { sourceTracks: [], ...carried },
    changes: { sourceTracks: [], ...carried },
    collection: { id: collection },
  });

  it('keeps of a change shown again the fields its first send carried, in their order', () => {
    const changes = selectCarriedChanges(redraw('song-3', 'songs'), kept);
    expect(JSON.stringify(changes)).toBe(JSON.stringify(carried));
  });

  it('keeps the field an update had before the change, and every field of a row it never kept', () => {
    const update = [{ ...insert, type: 'update' as const, original: { sourceTracks: [] } }];
    const whole = { sourceTracks: [], ...carried };
    expect(selectCarriedChanges(redraw('song-3', 'songs'), update)).toEqual(whole);
    expect(selectCarriedChanges(redraw('song-4', 'songs'), kept)).toEqual(whole);
    expect(selectCarriedChanges(redraw('song-3', 'tasks'), kept)).toEqual(whole);
  });
});

describe('nameWhatAuthorSaw', () => {
  it('adds the values a form opened on to what the change asks', () => {
    const seen = { label: 'Pause' };
    expect(nameWhatAuthorSaw({ sessionId: 's1' }, seen)).toEqual({ sessionId: 's1', seen });
    expect(nameWhatAuthorSaw(undefined, seen)).toEqual({ seen });
  });

  it('adds nothing to a change made in one tap on what is shown', () => {
    expect(nameWhatAuthorSaw({ sessionId: 's1' }, 'as-shown')).toEqual({ sessionId: 's1' });
    expect(nameWhatAuthorSaw(undefined, 'as-shown')).toBeUndefined();
  });
});

describe('forgetWhatWasSeen', () => {
  it('drops what a change saw when it is sent again, and keeps the rest of what it carries', () => {
    const input = { body: { artist: 'Ohm' }, seen: { artist: 'Volt' } };
    expect(forgetWhatWasSeen(input)).toEqual({ body: { artist: 'Ohm' } });
    expect(forgetWhatWasSeen({ setlistId: 'set-1' })).toEqual({ setlistId: 'set-1' });
  });

  it.each([undefined, null, true, 'seen'])('leaves %s as it is', (input) => {
    expect(forgetWhatWasSeen(input)).toBe(input);
  });
});

describe('nameWhatIsSeenNow', () => {
  it('names again, from what the phone holds, what a change sent again carries as seen', () => {
    const input = { setlistId: 'set-1', entryIds: ['b', 'a'], seen: { entryIdsSeen: ['a', 'b'] } };
    const typed = { setlistId: 'set-1', entryIds: ['b', 'a'] };
    const seeNow = vi.fn(() => ({ entryIdsSeen: ['a', 'c', 'b'] }));
    expect(nameWhatIsSeenNow(input, seeNow)).toEqual({
      ...typed,
      seen: { entryIdsSeen: ['a', 'c', 'b'] },
    });
    expect(seeNow).toHaveBeenCalledExactlyOnceWith(typed);
    expect(nameWhatIsSeenNow(typed, () => 'held')).toEqual({ ...typed, seen: 'held' });
  });

  it('keeps what a change saw while the phone has not read the lists it names', () => {
    const input = { songIds: ['a'], seen: { itemsSeen: [{ id: 'entry-1' }] } };
    expect(nameWhatIsSeenNow(input, () => undefined)).toEqual(input);
  });

  it('drops what was seen of a request that names nothing the phone holds', () => {
    const input = { body: { artist: 'Ohm' }, seen: { artist: 'Volt' } };
    expect(nameWhatIsSeenNow(input, undefined)).toEqual({ body: { artist: 'Ohm' } });
  });

  it.each([undefined, null, true, 'seen'])('leaves %s as it is', (input) => {
    expect(nameWhatIsSeenNow(input, () => 'held')).toBe(input);
  });
});
