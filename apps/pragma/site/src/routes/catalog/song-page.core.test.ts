import { describe, expect, it } from 'vitest';
import { describeSetlistsOfSong, selectSetlistsOfSong } from './song-page.core';

const UNTITLED = 'Untitled setlist';

function buildTwoSetlists(secondNameLength: number) {
  return [
    { id: 'a', name: 'a'.repeat(29), songIds: ['song-1'] },
    { id: 'b', name: 'b'.repeat(secondNameLength), songIds: ['song-1'] },
  ];
}

describe('selectSetlistsOfSong', () => {
  it('keeps the setlists holding the song, in the order given', () => {
    const setlists = [
      { id: 'b', name: 'Concert', songIds: ['song-1', 'song-2'] },
      { id: 'a', name: 'Practice', songIds: ['song-3'] },
      { id: 'c', name: 'Wedding', songIds: ['song-1'] },
    ];
    expect(selectSetlistsOfSong(setlists, 'song-1').map((setlist) => setlist.name)).toEqual([
      'Concert',
      'Wedding',
    ]);
  });
});

describe('describeSetlistsOfSong', () => {
  it('names every setlist holding the song on one line', () => {
    expect(
      describeSetlistsOfSong(
        [
          { id: 'a', name: 'Concert', songIds: ['song-1'] },
          { id: 'b', name: 'Practice', songIds: ['song-1'] },
        ],
        'song-1',
        UNTITLED,
      ),
    ).toEqual({
      kind: 'written',
      messageKey: 'catalog.inSetlists',
      names: 'Concert, Practice',
    });
  });

  it('names the setlists up to 60 characters in all, and lists them apart beyond', () => {
    expect(describeSetlistsOfSong(buildTwoSetlists(29), 'song-1', UNTITLED)).toEqual({
      kind: 'written',
      messageKey: 'catalog.inSetlists',
      names: `${'a'.repeat(29)}, ${'b'.repeat(29)}`,
    });
    const setlists = buildTwoSetlists(30);
    expect(describeSetlistsOfSong(setlists, 'song-1', UNTITLED)).toEqual({
      kind: 'counted',
      setlists,
    });
  });

  it('names a lone setlist however long its name', () => {
    const name = 'a'.repeat(61);
    expect(
      describeSetlistsOfSong([{ id: 'a', name, songIds: ['song-1'] }], 'song-1', UNTITLED),
    ).toEqual({
      kind: 'written',
      messageKey: 'catalog.inSetlists',
      names: name,
    });
  });

  it('gives a setlist without a name its stand-in', () => {
    const setlists = [
      { id: 'a', name: 'Concert', songIds: ['song-1'] },
      { id: 'b', name: '', songIds: ['song-1'] },
    ];
    expect(describeSetlistsOfSong(setlists, 'song-1', UNTITLED)).toMatchObject({
      names: 'Concert, Untitled setlist',
    });
  });

  it('says when the song is in no setlist', () => {
    expect(describeSetlistsOfSong([], 'song-1', UNTITLED)).toEqual({
      kind: 'written',
      messageKey: 'catalog.inNoSetlist',
      names: '',
    });
  });
});
