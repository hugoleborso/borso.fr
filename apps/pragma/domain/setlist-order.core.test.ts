import { describe, expect, it } from 'vitest';
import {
  arrangeReorder,
  arrangeReturnedSong,
  arrangeSeenReorder,
  arrangeSongAt,
  compareOrderChanges,
  countSongsBefore,
  countSongsBeforeEachBreak,
  listOrderConflicts,
  mergeOrder,
  mergeSetlistItems,
  placeBreakAfter,
  type SetlistItem,
  selectNextItemPosition,
} from './setlist-order.core';

const SONG_A: SetlistItem = { id: 'a', kind: 'song', position: 0 };
const PAUSE: SetlistItem = { id: 'p', kind: 'break', position: 1 };
const SONG_B: SetlistItem = { id: 'b', kind: 'song', position: 2 };
const SONG_C: SetlistItem = { id: 'c', kind: 'song', position: 3 };
const SET_WITH_PAUSE = [SONG_A, PAUSE, SONG_B, SONG_C];

// @FollowsBlueprint test-pure-unit
describe('mergeSetlistItems', () => {
  it('interleaves songs and breaks by their shared position', () => {
    const merged = mergeSetlistItems(
      [
        { id: 'b', position: 2 },
        { id: 'a', position: 0 },
      ],
      [{ id: 'p', position: 1 }],
    );

    expect(merged).toEqual([SONG_A, PAUSE, { ...SONG_B, position: 2 }]);
  });

  it('breaks a tie on the id, so two readers always agree on the order', () => {
    const merged = mergeSetlistItems(
      [
        { id: 'z', position: 4 },
        { id: 'y', position: 4 },
      ],
      [{ id: 'p', position: 4 }],
    );

    expect(merged.map((item) => item.id)).toEqual(['p', 'y', 'z']);
  });
});

describe('arrangeReturnedSong', () => {
  it('puts the song after the last song or break it followed', () => {
    expect(arrangeReturnedSong(SET_WITH_PAUSE, 'c', ['a', 'p'])).toEqual(['a', 'p', 'c', 'b']);
    expect(arrangeReturnedSong(SET_WITH_PAUSE, 'c', ['a'])).toEqual(['a', 'c', 'p', 'b']);
  });

  it('counts songs only when it is given a number, as older pages send', () => {
    expect(arrangeReturnedSong(SET_WITH_PAUSE, 'c', 0)).toEqual(['c', 'p', 'a', 'b']);
  });
});

describe('arrangeSongAt', () => {
  it('moves the song among the songs and keeps every break in its slot', () => {
    expect(arrangeSongAt(SET_WITH_PAUSE, 'c', 0)).toEqual(['c', 'p', 'a', 'b']);
    expect(arrangeSongAt(SET_WITH_PAUSE, 'a', 1)).toEqual(['b', 'p', 'a', 'c']);
  });

  it('puts the song last when the index is past the end', () => {
    expect(arrangeSongAt(SET_WITH_PAUSE, 'a', 9)).toEqual(['b', 'p', 'c', 'a']);
  });
});

describe('mergeOrder', () => {
  it.each([
    ['takes the order as given when nothing changed', 'abc', 'cab', 'cab'],
    ['leaves out what somebody removed', 'ac', 'cba', 'ca'],
    ['puts an added item right after the one it followed', 'abxc', 'cba', 'cbxa'],
    ['puts an item added first first', 'xabc', 'cba', 'xcba'],
    ['keeps two items added together together', 'axybc', 'cba', 'cbaxy'],
    ['keeps two items added first in their order', 'xyab', 'ba', 'xyba'],
    ['holds an addition and a removal at once', 'axc', 'cba', 'cax'],
    ['counts an item named twice once', 'abc', 'cacb', 'cab'],
    ['leaves the order alone when none of the named items is left', 'abc', 'yz', 'abc'],
    ['keeps an emptied setlist empty', '', 'ab', ''],
  ])('%s', (_case, current, requested, merged) => {
    expect(mergeOrder(Array.from(current), Array.from(requested))).toEqual(Array.from(merged));
  });
});

describe('arrangeReorder', () => {
  it('takes an order naming every song and every break as given', () => {
    expect(arrangeReorder(SET_WITH_PAUSE, ['b', 'c', 'p', 'a'])).toEqual(['b', 'c', 'p', 'a']);
  });

  it('keeps every break in its slot when the order names the songs only', () => {
    expect(arrangeReorder(SET_WITH_PAUSE, ['c', 'a', 'b'])).toEqual(['c', 'p', 'a', 'b']);
  });

  it('keeps a leading and a trailing break in their slots', () => {
    const runningOrder: SetlistItem[] = [
      { id: 'p1', kind: 'break', position: 0 },
      SONG_A,
      SONG_B,
      { id: 'p2', kind: 'break', position: 3 },
    ];

    expect(arrangeReorder(runningOrder, ['b', 'a'])).toEqual(['p1', 'b', 'a', 'p2']);
  });

  it('keeps every break in its slot when a song joined or left the songs named', () => {
    expect(arrangeReorder(SET_WITH_PAUSE, ['b', 'a'])).toEqual(['b', 'p', 'c', 'a']);
    expect(arrangeReorder(SET_WITH_PAUSE, ['c', 'x', 'b', 'a'])).toEqual(['c', 'p', 'b', 'a']);
  });

  it('puts a song added after a break back after it when the order names the break', () => {
    expect(arrangeReorder(SET_WITH_PAUSE, ['c', 'p', 'a'])).toEqual(['c', 'p', 'b', 'a']);
  });
});

describe('placeBreakAfter', () => {
  it('puts the new break right after its anchor', () => {
    expect(placeBreakAfter(['a', 'b', 'c'], 'b', 'p')).toEqual(['a', 'b', 'p', 'c']);
    expect(placeBreakAfter(['a', 'b'], 'b', 'p')).toEqual(['a', 'b', 'p']);
  });

  it('refuses an anchor that is not in the setlist', () => {
    expect(placeBreakAfter(['a', 'b'], 'x', 'p')).toBeNull();
  });
});

describe('countSongsBeforeEachBreak', () => {
  it('counts the songs played before each break', () => {
    const runningOrder: SetlistItem[] = [
      { id: 'p0', kind: 'break', position: 0 },
      ...SET_WITH_PAUSE,
      { id: 'p9', kind: 'break', position: 9 },
    ];

    expect(Object.fromEntries(countSongsBeforeEachBreak(runningOrder))).toEqual({
      p0: 0,
      p: 1,
      p9: 3,
    });
  });
});

describe('countSongsBefore', () => {
  it('counts within the setlist of each break and never across two', () => {
    const songsOfBoth = [
      { id: 'a', setlistId: 'one', position: 0 },
      { id: 'b', setlistId: 'one', position: 2 },
      { id: 'c', setlistId: 'two', position: 1 },
    ];
    const breaksOfBoth = [
      { id: 'p', setlistId: 'one', position: 1 },
      { id: 'q', setlistId: 'two', position: 0 },
      { id: 'r', setlistId: 'one', position: 3 },
    ];
    expect(countSongsBefore(songsOfBoth, breaksOfBoth)).toEqual([
      { id: 'p', setlistId: 'one', position: 1, songsBefore: 1 },
      { id: 'q', setlistId: 'two', position: 0, songsBefore: 0 },
      { id: 'r', setlistId: 'one', position: 3, songsBefore: 2 },
    ]);
  });
});

describe('selectNextItemPosition', () => {
  it('starts an empty setlist at zero', () => {
    expect(selectNextItemPosition([])).toBe(0);
  });

  it('goes past the last item, even when a deleted song left a gap', () => {
    expect(selectNextItemPosition([SONG_A, PAUSE, SONG_C])).toBe(4);
  });
});

function compare(seen: string, current: string, requested: string) {
  return compareOrderChanges(seen.split(''), current.split(''), requested.split(''));
}

describe('compareOrderChanges', () => {
  it('refuses two different orders of the items both kept', () => {
    expect(compare('ABC', 'BAC', 'CBA')).toBe('conflict');
    expect(compare('ABC', 'CBA', 'BAC')).toBe('conflict');
    expect(compare('ABCD', 'BACD', 'ACB')).toBe('conflict');
  });

  it('takes an order whose author saw the current one, or asks for the current one', () => {
    expect(compare('ABC', 'ABC', 'CBA')).toBe('requested');
    expect(compare('ABC', 'CBA', 'CBA')).toBe('requested');
    expect(compare('ABC', 'ABCD', 'BAC')).toBe('requested');
    expect(compare('ABC', 'AC', 'CBA')).toBe('requested');
  });

  it('sees no new order when the request keeps the order its author saw', () => {
    expect(compare('ABC', 'CBA', 'ABC')).toBe('none');
    expect(compare('ABC', 'CBA', 'ABDC')).toBe('none');
    expect(compare('ABC', 'BA', 'CAB')).toBe('none');
    expect(compare('ABC', 'AB', 'CAB')).toBe('none');
    expect(compare('', 'AB', 'BA')).toBe('none');
  });

  it('reads an order its author names with one item twice as if named once', () => {
    expect(compare('AAB', 'AB', 'BA')).toBe('requested');
    expect(compare('AAB', 'AB', 'AB')).toBe('none');
  });
});

describe('listOrderConflicts', () => {
  it('names the order when its author saw another order than the stored one', () => {
    expect(listOrderConflicts(['a', 'b', 'c'], ['b', 'a', 'c'], ['c', 'b', 'a'])).toEqual([
      'order',
    ]);
  });

  it('names nothing when its author saw the stored order, or names nothing seen', () => {
    expect(listOrderConflicts(['a', 'b', 'c'], ['a', 'b', 'c'], ['c', 'b', 'a'])).toEqual([]);
    expect(listOrderConflicts(undefined, ['b', 'a', 'c'], ['c', 'b', 'a'])).toEqual([]);
  });
});

describe('arrangeSeenReorder', () => {
  const runningOrder = ['a', 'break', 'b', 'c'].map((id, position) => ({
    id,
    position,
    kind: id === 'break' ? ('break' as const) : ('song' as const),
  }));

  it('applies an order that names nothing seen as it is asked', () => {
    expect(arrangeSeenReorder(runningOrder, ['c', 'b', 'a'], undefined)).toEqual({
      orderedIds: ['c', 'break', 'b', 'a'],
      conflictingParts: [],
    });
  });

  it('applies an order whose author saw the stored one', () => {
    expect(arrangeSeenReorder(runningOrder, ['c', 'b', 'a'], ['a', 'break', 'b', 'c'])).toEqual({
      orderedIds: ['c', 'break', 'b', 'a'],
      conflictingParts: [],
    });
  });

  it('names the order as the part that conflicts, and leaves the stored one', () => {
    expect(arrangeSeenReorder(runningOrder, ['c', 'b', 'a'], ['b', 'a', 'c'])).toEqual({
      orderedIds: ['a', 'break', 'b', 'c'],
      conflictingParts: ['order'],
    });
  });

  it('keeps the stored order when the request repeats the order its author saw', () => {
    expect(arrangeSeenReorder(runningOrder, ['c', 'b', 'a'], ['c', 'b', 'a'])).toEqual({
      orderedIds: ['a', 'break', 'b', 'c'],
      conflictingParts: [],
    });
  });
});
