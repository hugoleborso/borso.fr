import { describe, expect, it } from 'vitest';
import {
  groupBreaksBySongsBefore,
  listTrailingBreakCounts,
  interleaveBreaks,
  isBreakLine,
  isSubmitKey,
  listIdsBefore,
  type PlacedBreak,
  selectBreakTitle,
  selectChangedLabel,
  takeBackSentLabel,
  toOrderRows,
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

describe('break labels', () => {
  it('titles an unnamed break with the fallback', () => {
    expect(selectBreakTitle('', 'Break')).toBe('Break');
    expect(selectBreakTitle('Intermission', 'Break')).toBe('Intermission');
  });

  it('answers the trimmed draft only when it differs from the saved label', () => {
    expect(selectChangedLabel(' Intermission ', 'Intermission')).toBeNull();
    expect(selectChangedLabel(' Tune ', 'Intermission')).toBe('Tune');
  });

  it('names again the label seen before a refused one, under the text typed since', () => {
    expect(takeBackSentLabel({ text: 'Raffle', seen: 'Raf' }, 'Raf', 'Bar')).toEqual({
      text: 'Raffle',
      seen: 'Bar',
    });
    const typedLater = { text: 'Raffle', seen: 'Tuning' };
    expect(takeBackSentLabel(typedLater, 'Raf', 'Bar')).toBe(typedLater);
    expect(takeBackSentLabel(null, 'Raf', 'Bar')).toBeNull();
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

describe('listTrailingBreakCounts', () => {
  it('names the places at or past the last song, where no song draws the break', () => {
    const grouped = new Map([
      [0, []],
      [2, []],
      [3, []],
    ]);
    expect(listTrailingBreakCounts(grouped, 2)).toEqual([2, 3]);
    expect(listTrailingBreakCounts(grouped, 4)).toEqual([]);
  });
});
