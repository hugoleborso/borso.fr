import { describe, expect, it } from 'vitest';
import type { SetlistEditorSong } from './setlist-editor.utils';
import {
  type FilterableEntry,
  filterEntriesForMember,
  describeHeldInstrumentsByEntryId,
  type BandInstrument,
} from './setlist-filter.core';

const HUGO = 'hugo-id';
const PAULINE = 'pauline-id';
const ADRIEN = 'adrien-id';
const GUITAR = 'guitar-id';
const BASS = 'bass-id';
const DRUMS = 'drums-id';

const ALPHA_SONG_ID = 'song-alpha';
const BRAVO_SONG_ID = 'song-bravo';
const CHARLIE_SONG_ID = 'song-charlie';

function buildSong(
  id: string,
  defaultLineup: Record<string, readonly string[]>,
): SetlistEditorSong {
  return { id, title: id, sourceTracks: [], artist: '', defaultLineup };
}

function buildEntry(
  id: string,
  songId: string,
  lineupOverride: Record<string, readonly string[]> | null = null,
): FilterableEntry {
  return { id, songId, lineupOverride };
}

// @FollowsBlueprint test-pure-unit
describe('filterEntriesForMember', () => {
  it('returns every entry with an empty instrument map when no member is selected', () => {
    const songsById = { [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [GUITAR] }) };
    const setlistEntries = [buildEntry('e1', ALPHA_SONG_ID), buildEntry('e2', ALPHA_SONG_ID)];
    expect(filterEntriesForMember(setlistEntries, songsById, null)).toEqual({
      visibleEntries: setlistEntries,
      instrumentIdsByEntryId: {},
    });
  });

  it('returns no entries when the selected member appears in zero lineups', () => {
    const songsById = { [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [GUITAR] }) };
    const setlistEntries = [buildEntry('e1', ALPHA_SONG_ID)];
    expect(filterEntriesForMember(setlistEntries, songsById, PAULINE)).toEqual({
      visibleEntries: [],
      instrumentIdsByEntryId: {},
    });
  });

  it('filters down to the entries where the member plays and reports their instrument', () => {
    const songsById = {
      [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [GUITAR], [PAULINE]: [BASS] }),
      [BRAVO_SONG_ID]: buildSong(BRAVO_SONG_ID, { [HUGO]: [BASS] }),
      [CHARLIE_SONG_ID]: buildSong(CHARLIE_SONG_ID, { [PAULINE]: [GUITAR], [ADRIEN]: [DRUMS] }),
    };
    const setlistEntries = [
      buildEntry('e1', ALPHA_SONG_ID),
      buildEntry('e2', BRAVO_SONG_ID),
      buildEntry('e3', CHARLIE_SONG_ID),
    ];
    expect(filterEntriesForMember(setlistEntries, songsById, HUGO)).toEqual({
      visibleEntries: [setlistEntries[0], setlistEntries[1]],
      instrumentIdsByEntryId: { e1: [GUITAR], e2: [BASS] },
    });
  });

  it('lets a lineup override take precedence over the song default when resolving', () => {
    const songsById = {
      [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [GUITAR] }),
    };
    const setlistEntries = [buildEntry('e1', ALPHA_SONG_ID, { [HUGO]: [BASS] })];
    expect(filterEntriesForMember(setlistEntries, songsById, HUGO)).toEqual({
      visibleEntries: setlistEntries,
      instrumentIdsByEntryId: { e1: [BASS] },
    });
  });

  it('reports every instrument the member holds on one song', () => {
    const songsById = {
      [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [DRUMS, GUITAR] }),
    };
    const setlistEntries = [buildEntry('e1', ALPHA_SONG_ID)];
    expect(filterEntriesForMember(setlistEntries, songsById, HUGO).instrumentIdsByEntryId).toEqual({
      e1: [DRUMS, GUITAR],
    });
  });

  it('drops an entry where the override sits the member out explicitly', () => {
    const songsById = {
      [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [GUITAR] }),
    };
    const setlistEntries = [buildEntry('e1', ALPHA_SONG_ID, { [HUGO]: [] })];
    expect(filterEntriesForMember(setlistEntries, songsById, HUGO)).toEqual({
      visibleEntries: [],
      instrumentIdsByEntryId: {},
    });
  });

  it('drops an entry where the song default sits the member out', () => {
    const songsById = {
      [ALPHA_SONG_ID]: buildSong(ALPHA_SONG_ID, { [HUGO]: [] }),
    };
    const setlistEntries = [buildEntry('e1', ALPHA_SONG_ID)];
    expect(filterEntriesForMember(setlistEntries, songsById, HUGO)).toEqual({
      visibleEntries: [],
      instrumentIdsByEntryId: {},
    });
  });

  it('drops an entry pointing to an unknown song id', () => {
    const songsById: Record<string, SetlistEditorSong> = {};
    const setlistEntries = [buildEntry('e1', 'orphan-song-id')];
    expect(filterEntriesForMember(setlistEntries, songsById, HUGO)).toEqual({
      visibleEntries: [],
      instrumentIdsByEntryId: {},
    });
  });
});

describe('describeHeldInstrumentsByEntryId', () => {
  const instruments: readonly BandInstrument[] = [
    { id: DRUMS, name: 'Batterie', icon: 'drum' },
    { id: GUITAR, name: 'Guitare', icon: 'guitar' },
    { id: 'lead-guitar-id', name: 'Guitare lead', icon: 'guitar' },
    { id: 'kazoo-id', name: 'Kazoo', icon: 'music' },
  ];

  it('names an instrument only when its icon stands for another one too', () => {
    expect(describeHeldInstrumentsByEntryId({ e1: [DRUMS, GUITAR] }, instruments)).toEqual({
      e1: [
        { instrumentId: DRUMS, name: 'Batterie', icon: 'drum', isNameNeeded: false },
        { instrumentId: GUITAR, name: 'Guitare', icon: 'guitar', isNameNeeded: true },
      ],
    });
  });

  it('names an instrument drawn with the generic glyph', () => {
    expect(describeHeldInstrumentsByEntryId({ e3: ['kazoo-id'] }, instruments)).toEqual({
      e3: [{ instrumentId: 'kazoo-id', name: 'Kazoo', icon: 'music', isNameNeeded: true }],
    });
  });

  it('drops an instrument the list no longer has', () => {
    expect(describeHeldInstrumentsByEntryId({ e2: ['gone'] }, instruments)).toEqual({ e2: [] });
  });
});
