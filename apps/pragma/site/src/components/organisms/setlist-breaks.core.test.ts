import { describe, expect, it } from 'vitest';
import {
  arrangeStored,
  groupBreaksBySongsBefore,
  interleaveBreaks,
  isBreakLine,
  isSubmitKey,
  listIdsBefore,
  listItemIds,
  placeIdAfter,
  type PlacedBreak,
  recountSongsBefore,
  selectBreakTitle,
  selectChangedLabel,
  selectInsertedBreakPosition,
  toOrderRows,
  withdrawSongFromBreaks,
} from './setlist-breaks.core';

const OPENING: PlacedBreak = { id: 'p0', label: '', position: 0, songsBefore: 0 };
const INTERMISSION: PlacedBreak = { id: 'p1', label: 'Intermission', position: 3, songsBefore: 2 };
const TUNING: PlacedBreak = { id: 'p2', label: 'Tune', position: 2, songsBefore: 2 };

// @FollowsBlueprint test-pure-unit
describe('groupBreaksBySongsBefore', () => {
  it('groups breaks by the songs played before them, in position order', () => {
    const grouped = groupBreaksBySongsBefore([INTERMISSION, OPENING, TUNING]);

    expect(Object.fromEntries(grouped)).toEqual({ 0: [OPENING], 2: [TUNING, INTERMISSION] });
  });
});

describe('interleaveBreaks', () => {
  it('puts each break before the song that follows it', () => {
    const lines = interleaveBreaks(['a', 'b', 'c'], [INTERMISSION, OPENING]);

    expect(lines).toEqual([
      { kind: 'break', setlistBreak: OPENING },
      { kind: 'song', entry: 'a', songIndex: 0 },
      { kind: 'song', entry: 'b', songIndex: 1 },
      { kind: 'break', setlistBreak: INTERMISSION },
      { kind: 'song', entry: 'c', songIndex: 2 },
    ]);
  });

  it('keeps a break after the last song, even when the songs it counted are gone', () => {
    const lines = interleaveBreaks(['a'], [INTERMISSION, { ...OPENING, songsBefore: 1 }]);

    expect(lines.map((line) => line.kind)).toEqual(['song', 'break', 'break']);
  });
});

describe('recountSongsBefore', () => {
  it('places each break where the new order puts it', () => {
    const moved = recountSongsBefore([OPENING, INTERMISSION], ['a', 'p1', 'b', 'p0']);

    expect(moved).toEqual([
      { ...OPENING, songsBefore: 2, position: 3 },
      { ...INTERMISSION, songsBefore: 1, position: 1 },
    ]);
  });

  it('leaves a break the order does not name untouched', () => {
    expect(recountSongsBefore([OPENING], ['a', 'b'])).toEqual([OPENING]);
  });
});

describe('withdrawSongFromBreaks', () => {
  it('pulls back every break played after the removed song, and leaves the others', () => {
    const left = withdrawSongFromBreaks([OPENING, INTERMISSION], 1);

    expect(left).toEqual([OPENING, { ...INTERMISSION, songsBefore: 1 }]);
  });

  it('leaves a break that sits right before the removed song', () => {
    expect(withdrawSongFromBreaks([INTERMISSION], 2)).toEqual([INTERMISSION]);
  });
});

describe('break labels', () => {
  it('titles an unnamed break with the fallback', () => {
    expect(selectBreakTitle('', 'Break')).toBe('Break');
    expect(selectBreakTitle('Intermission', 'Break')).toBe('Intermission');
  });

  it('answers the trimmed draft only when it differs from the saved label', () => {
    expect(selectChangedLabel(' Intermission ', 'Intermission')).toBeNull();
    expect(selectChangedLabel(' Tune ', 'Intermission')).toBe('Tune');
  });

  it('submits on Enter only', () => {
    expect(isSubmitKey('Enter')).toBe(true);
    expect(isSubmitKey('a')).toBe(false);
  });

  it('tells a break line from a song line', () => {
    expect(isBreakLine({ kind: 'break' })).toBe(true);
    expect(isBreakLine({ kind: 'song' })).toBe(false);
  });
});

describe('toOrderRows', () => {
  it('names each song from the catalogue, each break by its label, and an unknown song by nothing', () => {
    const rows = toOrderRows(
      interleaveBreaks(
        [
          { id: 'e1', songId: 'song-dreams', energy: 4 },
          { id: 'e2', songId: '0123456789abcdef', energy: null },
        ],
        [
          { ...INTERMISSION, songsBefore: 1 },
          { ...OPENING, label: '', songsBefore: 2 },
        ],
      ),
      { 'song-dreams': { title: 'Dreams', durationSeconds: 257, baseEnergy: 6 } },
      'Break',
    );

    expect(rows).toEqual([
      {
        id: 'e1',
        kind: 'song',
        title: 'Dreams',
        durationSeconds: 257,
        entryEnergy: 4,
        songEnergy: 6,
      },
      {
        id: 'p1',
        kind: 'break',
        title: 'Intermission',
        durationSeconds: null,
        entryEnergy: null,
        songEnergy: null,
      },
      {
        id: 'e2',
        kind: 'song',
        title: '',
        durationSeconds: null,
        entryEnergy: null,
        songEnergy: null,
      },
      {
        id: 'p0',
        kind: 'break',
        title: 'Break',
        durationSeconds: null,
        entryEnergy: null,
        songEnergy: null,
      },
    ]);
  });
});

describe('listItemIds', () => {
  it('lists the songs and the breaks in the order they are played', () => {
    expect(listItemIds(['a', 'b'], [INTERMISSION, { ...OPENING, songsBefore: 1 }])).toEqual([
      'a',
      'p0',
      'b',
      'p1',
    ]);
  });
});

describe('placeIdAfter', () => {
  it.each([
    ['after the last item it followed', ['a', 'b', 'c', 'n'], ['a', 'b'], ['a', 'b', 'n', 'c']],
    ['after an item it followed that came back', ['z', 'a', 'c', 'n'], ['a'], ['z', 'a', 'n', 'c']],
    ['after the ones left when one is gone', ['a', 'c'], ['a', 'gone'], ['a', 'n', 'c']],
    ['first when it followed nothing', ['a', 'n'], [], ['n', 'a']],
  ])('places the id %s', (_name, ids, precedingIds, placed) => {
    expect(placeIdAfter(ids, 'n', precedingIds)).toEqual(placed);
  });
});

describe('listIdsBefore', () => {
  it.each([
    ['nothing removed before', ['a', 'b', 'c'], [], ['a']],
    ['the song before it already removed', ['b', 'c'], [{ id: 'a', precedingIds: [] }], ['a']],
    [
      'two songs before it already removed, the first one first',
      ['b', 'c'],
      [
        { id: 'z', precedingIds: [] },
        { id: 'a', precedingIds: ['z'] },
      ],
      ['z', 'a'],
    ],
    [
      'a refused song moved since its removal',
      ['b', 'c', 'a'],
      [{ id: 'a', precedingIds: [] }],
      [],
    ],
  ])('lists what stood before a song, with %s', (_name, shownIds, removedEarlier, before) => {
    expect(listIdsBefore(shownIds, 'b', removedEarlier)).toEqual(before);
  });
});

describe('selectInsertedBreakPosition', () => {
  it('puts a new break right after its song, before the breaks already there', () => {
    const inserted = {
      ...TUNING,
      id: 'new',
      position: selectInsertedBreakPosition([OPENING, INTERMISSION, TUNING], 2),
    };
    const grouped = groupBreaksBySongsBefore([OPENING, INTERMISSION, TUNING, inserted]);
    expect(grouped.get(2)?.map((setlistBreak) => setlistBreak.id)).toEqual(['new', 'p2', 'p1']);
  });

  it('takes the place after the song when no break is there', () => {
    expect(selectInsertedBreakPosition([OPENING], 3)).toBe(3);
  });
});

// @FollowsBlueprint test-pure-unit
describe('arrangeStored', () => {
  it.each([
    ['keeps the order shown when nothing is missing from it', ['b', 'a'], ['a', 'b'], ['a', 'b']],
    ['leaves a returned song where the member moved it', ['a', 'b'], ['b', 'a'], ['b', 'a']],
    ['drops what is stored nowhere', ['a'], ['a', 'b'], ['a']],
    ['puts a song back where it was removed', ['b', 'p', 'a'], ['b', 'p'], ['a', 'b', 'p']],
    [
      'puts an unknown one after what is stored before it',
      ['b', 'x', 'p'],
      ['b', 'p'],
      ['b', 'x', 'p'],
    ],
  ])('%s', (_name, storedIds, shownIds, expected) => {
    const removedEarlier = [
      { id: 'a', precedingIds: ['b', 'p'] },
      { id: 'a', precedingIds: [] },
      { id: 'b', precedingIds: ['a'] },
    ];
    expect(arrangeStored(storedIds, shownIds, removedEarlier)).toEqual(expected);
  });
});
