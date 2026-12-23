import { describe, expect, it } from 'vitest';
import {
  describeEntryLineup,
  indexLineupChangesTonight,
  type EntryLineupInput,
  listLineupChangesTonight,
  toggleTonightInstrument,
} from './entry-lineup-change.core';

const INPUT: EntryLineupInput = {
  songDefaultLineup: { anna: ['guitar'], bruno: ['bass', 'voice'] },
  lineupOverride: { anna: ['voice'], clara: [] },
  members: [
    { id: 'anna', firstName: 'Anna', color: '#e07a5f' },
    { id: 'bruno', firstName: 'Bruno', color: '#3d8b8b' },
    { id: 'clara', firstName: 'Clara', color: '#7a4a8b' },
  ],
  instruments: [
    { id: 'voice', name: 'Voice', icon: 'mic-vocal' },
    { id: 'guitar', name: 'Guitar', icon: 'guitar' },
    { id: 'bass', name: 'Bass', icon: 'bass' },
  ],
};

describe('describeEntryLineup', () => {
  it('gives every member tonight’s instruments and whether they differ from the song', () => {
    expect(describeEntryLineup(INPUT)).toEqual([
      {
        memberId: 'anna',
        firstName: 'Anna',
        color: '#e07a5f',
        heldInstrumentIds: ['voice'],
        heldInstruments: [
          { instrumentId: 'voice', name: 'Voice', icon: 'mic-vocal', isNameNeeded: false },
        ],
        isChangedTonight: true,
      },
      {
        memberId: 'bruno',
        firstName: 'Bruno',
        color: '#3d8b8b',
        heldInstrumentIds: ['bass', 'voice'],
        heldInstruments: [
          { instrumentId: 'voice', name: 'Voice', icon: 'mic-vocal', isNameNeeded: false },
          { instrumentId: 'bass', name: 'Bass', icon: 'bass', isNameNeeded: false },
        ],
        isChangedTonight: false,
      },
      {
        memberId: 'clara',
        firstName: 'Clara',
        color: '#7a4a8b',
        heldInstrumentIds: [],
        heldInstruments: [],
        isChangedTonight: false,
      },
    ]);
  });

  it('treats the same instruments in another order as no change', () => {
    const rows = describeEntryLineup({ ...INPUT, lineupOverride: { bruno: ['voice', 'bass'] } });
    expect(rows.map((row) => row.isChangedTonight)).toEqual([false, false, false]);
  });

  it('writes the name beside a glyph two held instruments share, and beside the generic glyph', () => {
    const [anna] = describeEntryLineup({
      ...INPUT,
      instruments: [
        ...INPUT.instruments,
        { id: 'lead', name: 'Lead', icon: 'guitar' },
        { id: 'kazoo', name: 'Kazoo', icon: 'music' },
      ],
      lineupOverride: { anna: ['guitar', 'lead', 'voice', 'kazoo'] },
    });
    expect(
      anna?.heldInstruments.map((instrument) => [instrument.name, instrument.isNameNeeded]),
    ).toEqual([
      ['Voice', false],
      ['Guitar', true],
      ['Lead', true],
      ['Kazoo', true],
    ]);
  });

  it('counts a member who sits out tonight as a change', () => {
    const rows = describeEntryLineup({ ...INPUT, lineupOverride: { bruno: ['bass'] } });
    expect(rows.map((row) => row.isChangedTonight)).toEqual([false, true, false]);
  });
});

describe('listLineupChangesTonight', () => {
  it('keeps the changed members only', () => {
    expect(listLineupChangesTonight(INPUT).map((row) => row.memberId)).toEqual(['anna']);
  });

  it('is empty with no override', () => {
    expect(listLineupChangesTonight({ ...INPUT, lineupOverride: null })).toEqual([]);
  });
});

describe('toggleTonightInstrument', () => {
  const rows = describeEntryLineup(INPUT);

  it('adds an instrument to one member and keeps the others as they are', () => {
    expect(toggleTonightInstrument(rows, 'clara', 'guitar')).toEqual({
      anna: ['voice'],
      bruno: ['bass', 'voice'],
      clara: ['guitar'],
    });
  });

  it('takes an instrument off the member who held it', () => {
    expect(toggleTonightInstrument(rows, 'bruno', 'voice')).toEqual({
      anna: ['voice'],
      bruno: ['bass'],
      clara: [],
    });
  });
});

describe('indexLineupChangesTonight', () => {
  it('keys tonight’s changes by entry, with no change for a song the catalogue lost', () => {
    const changes = indexLineupChangesTonight({
      entries: [
        { id: 'entry-1', songId: 'one', lineupOverride: { anna: ['voice'] } },
        { id: 'entry-2', songId: 'lost', lineupOverride: null },
      ],
      songsById: { one: { defaultLineup: { anna: ['guitar'] } } },
      members: INPUT.members,
      instruments: INPUT.instruments,
    });
    expect(changes['entry-1']?.map((row) => row.memberId)).toEqual(['anna']);
    expect(changes['entry-2']).toBeUndefined();
  });

  it('tells no change while the instruments are unread', () => {
    expect(
      indexLineupChangesTonight({
        entries: [{ id: 'entry-1', songId: 'one', lineupOverride: { anna: ['voice'] } }],
        songsById: { one: { defaultLineup: { anna: ['guitar'] } } },
        members: INPUT.members,
        instruments: undefined,
      }),
    ).toEqual({});
  });
});
