import { describe, expect, it } from 'vitest';
import {
  buildLineupColumn,
  EVERYONE_KEY,
  INSTRUMENT_ICON_GLYPH,
  isChipFocused,
  LINEUP_SLOT_WIDTH_PX,
  type LineupColumnView,
  naturalColumnWidth,
  OVERFLOW_COUNTER_WIDTH_PX,
  selectChosenInstrumentIds,
  selectInstrumentIdsNamedInWords,
  selectLineupColumnKind,
  sliceColumnToWidth,
  type SlotInstrument,
  slotsFittingWidth,
} from './lineup-slots.core';

const ANA = { id: 'ana', color: '#ff0000' };
const BEN = { id: 'ben', color: '#00ff00' };
const CAM = { id: 'cam', color: '#0000ff' };

function instrument(overrides: Partial<SlotInstrument> & { id: string }): SlotInstrument {
  return { name: overrides.id, icon: 'music', position: 0, ...overrides };
}

const VOICE = instrument({ id: 'voice', name: 'Voice', icon: 'mic-vocal', position: 0 });
const GUITAR = instrument({ id: 'guitar', name: 'Guitar', icon: 'guitar', position: 1 });
const BASS = instrument({ id: 'bass', name: 'Bass', icon: 'bass', position: 2 });
const DRUMS = instrument({ id: 'drums', name: 'Drums', icon: 'drum', position: 3 });

// @FollowsBlueprint test-pure-unit
describe('buildLineupColumn', () => {
  it('draws nothing, and does not say nobody plays, for a lineup nobody knows', () => {
    const column = buildLineupColumn({ instruments: [VOICE], lineup: null, members: [ANA] });
    expect(column).toEqual({ slots: [], isUnassigned: false });
  });

  it('draws one slot per instrument held, ordered by the stored position, never by name', () => {
    const view = buildLineupColumn({
      instruments: [DRUMS, VOICE, BASS, GUITAR],
      lineup: { [ANA.id]: ['drums', 'voice'], [BEN.id]: ['bass'], [CAM.id]: ['guitar'] },
      members: [ANA, BEN, CAM],
    });
    expect(view.slots.map((slot) => slot.instrumentName)).toEqual([
      'Voice',
      'Guitar',
      'Bass',
      'Drums',
    ]);
  });

  it('breaks a tie on the name, so two instruments at one position still settle', () => {
    const view = buildLineupColumn({
      instruments: [
        instrument({ id: 'zither', name: 'Zither', position: 0 }),
        instrument({ id: 'alto', name: 'Alto', position: 0 }),
      ],
      lineup: { [ANA.id]: ['zither', 'alto'] },
      members: [ANA],
    });
    expect(view.slots.map((slot) => slot.instrumentName)).toEqual(['Alto', 'Zither']);
  });

  it('leaves out every instrument nobody holds on this song', () => {
    const view = buildLineupColumn({
      instruments: [VOICE, GUITAR, BASS, DRUMS],
      lineup: { [BEN.id]: ['guitar'], [ANA.id]: [] },
      members: [ANA, BEN],
    });
    expect(view.slots.map((slot) => slot.instrumentName)).toEqual(['Guitar']);
  });

  it('draws a slot per holder when two members share one instrument, in member order', () => {
    const view = buildLineupColumn({
      instruments: [VOICE, GUITAR],
      lineup: { [BEN.id]: ['voice'], [ANA.id]: ['voice', 'guitar'] },
      members: [ANA, BEN],
    });
    expect(view.slots.map((slot) => [slot.instrumentName, slot.holderColor])).toEqual([
      ['Voice', ANA.color],
      ['Voice', BEN.color],
      ['Guitar', ANA.color],
    ]);
    expect(new Set(view.slots.map((slot) => slot.slotKey)).size).toBe(3);
  });

  it('draws nothing when the song has no lineup at all', () => {
    const view = buildLineupColumn({ instruments: [VOICE, GUITAR], lineup: {}, members: [ANA] });
    expect(view.slots).toEqual([]);
  });

  it('ignores a lineup entry for a member the band no longer has', () => {
    const view = buildLineupColumn({
      instruments: [VOICE],
      lineup: { gone: ['voice'] },
      members: [ANA],
    });
    expect(view.slots).toEqual([]);
  });

  it('draws the glyph the instrument chose', () => {
    const view = buildLineupColumn({
      instruments: [VOICE],
      lineup: { [ANA.id]: ['voice'] },
      members: [ANA],
    });
    expect(view.slots[0]?.glyph).toBe(INSTRUMENT_ICON_GLYPH['mic-vocal']);
  });
});

function columnOf(...names: readonly string[]): LineupColumnView {
  return {
    slots: names.map((name) => ({
      slotKey: name,
      instrumentName: name,
      glyph: INSTRUMENT_ICON_GLYPH.music,
      holderColor: ANA.color,
    })),
    isUnassigned: names.length === 0,
  };
}

const FOUR_SLOTS_EXACTLY_PX = 4 * LINEUP_SLOT_WIDTH_PX;

describe('slotsFittingWidth', () => {
  it('holds nothing back before the column has been measured', () => {
    expect(slotsFittingWidth(4, null)).toBe(4);
  });

  it('shows nothing but the counter when the column was measured at nothing', () => {
    expect(slotsFittingWidth(4, 0)).toBe(0);
  });

  it('keeps every slot when they fit to the pixel', () => {
    expect(slotsFittingWidth(4, FOUR_SLOTS_EXACTLY_PX)).toBe(4);
  });

  it('gives up two slots for the counter as soon as one pixel is missing', () => {
    expect(slotsFittingWidth(4, FOUR_SLOTS_EXACTLY_PX - 1)).toBe(2);
  });

  it('never returns a negative count when the room is narrower than the counter', () => {
    expect(slotsFittingWidth(1, OVERFLOW_COUNTER_WIDTH_PX - LINEUP_SLOT_WIDTH_PX - 1)).toBe(0);
  });
});

describe('sliceColumnToWidth', () => {
  it('shows the whole column and no counter while the width is unknown', () => {
    const view = sliceColumnToWidth(columnOf('Voice', 'Guitar'), null);
    expect(view.slots).toHaveLength(2);
    expect(view.hasOverflow).toBe(false);
    expect(view.overflowCount).toBe(0);
  });

  it('counts the slots the width dropped and names them for the tooltip', () => {
    const view = sliceColumnToWidth(
      columnOf('Voice', 'Guitar', 'Bass', 'Drums'),
      FOUR_SLOTS_EXACTLY_PX - 1,
    );
    expect(view.slots.map((slot) => slot.instrumentName)).toEqual(['Voice', 'Guitar']);
    expect(view.overflowCount).toBe(2);
    expect(view.overflowInstrumentNames).toEqual(['Bass', 'Drums']);
    expect(view.hasOverflow).toBe(true);
  });

  it('shows the whole lineup when there is room for it', () => {
    const view = sliceColumnToWidth(
      columnOf('Voice', 'Voice', 'Guitar', 'Bass'),
      FOUR_SLOTS_EXACTLY_PX,
    );
    expect(view.slots).toHaveLength(4);
    expect(view.hasOverflow).toBe(false);
  });
});

describe('selectLineupColumnKind', () => {
  it('calls a column nobody holds an instrument in empty', () => {
    expect(selectLineupColumnKind({ slots: [], isUnassigned: true })).toBe('empty');
  });

  it('keeps a held lineup filled while its members and instruments are still loading', () => {
    const column = buildLineupColumn({
      instruments: [],
      lineup: { [ANA.id]: ['instrument-voice'] },
      members: [],
    });
    expect(column.slots).toHaveLength(0);
    expect(selectLineupColumnKind(column)).toBe('filled');
  });

  it('keeps a lineup filled when one member holds an instrument and another none', () => {
    const column = buildLineupColumn({
      instruments: [],
      lineup: { [ANA.id]: ['instrument-voice'], bob: [] },
      members: [],
    });
    expect(selectLineupColumnKind(column)).toBe('filled');
  });

  it('calls a lineup whose members hold no instrument empty', () => {
    const column = buildLineupColumn({ instruments: [], lineup: { [ANA.id]: [] }, members: [] });
    expect(selectLineupColumnKind(column)).toBe('empty');
  });

  it('calls a column with one held instrument filled', () => {
    expect(selectLineupColumnKind(columnOf('Voice'))).toBe('filled');
  });
});

describe('naturalColumnWidth', () => {
  it('asks for one slot width per slot', () => {
    expect(naturalColumnWidth(columnOf('Voice', 'Guitar'))).toBe(2 * LINEUP_SLOT_WIDTH_PX);
  });

  it('lets an empty column size itself to its no-lineup label', () => {
    expect(naturalColumnWidth({ slots: [], isUnassigned: true })).toBe('auto');
  });
});

describe('selectInstrumentIdsNamedInWords', () => {
  it('draws a specific glyph alone and writes the name beside the generic one', () => {
    expect(
      selectInstrumentIdsNamedInWords([
        { id: 'guitar', icon: 'guitar' },
        { id: 'kazoo', icon: 'music' },
      ]),
    ).toEqual(new Set(['kazoo']));
  });

  it('writes the name of every instrument whose glyph another one on the row shares', () => {
    expect(
      selectInstrumentIdsNamedInWords([
        { id: 'rhythm', icon: 'guitar' },
        { id: 'lead', icon: 'guitar' },
        { id: 'bass', icon: 'bass' },
      ]),
    ).toEqual(new Set(['rhythm', 'lead']));
  });

  it('writes no name on an empty row', () => {
    expect(selectInstrumentIdsNamedInWords([])).toEqual(new Set());
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectChosenInstrumentIds', () => {
  const instruments = [VOICE, GUITAR, BASS];

  it('gives the instruments pressed, in the order of the band', () => {
    expect(selectChosenInstrumentIds(instruments, new Set(['bass', 'voice']), ['bass'])).toEqual([
      'voice',
      'bass',
    ]);
  });

  it('gives none once everyone is pressed, and drops everyone once an instrument is', () => {
    const chosenKeys = new Set([EVERYONE_KEY, 'bass']);
    expect(selectChosenInstrumentIds(instruments, chosenKeys, ['bass'])).toEqual([]);
    expect(selectChosenInstrumentIds(instruments, chosenKeys, [])).toEqual(['bass']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isChipFocused', () => {
  it('holds for the first instrument of the first member, when the sheet opens on it', () => {
    const first = { isFocusedOnOpen: true, rowIndex: 0, instrumentIndex: 0 };
    expect(isChipFocused(first)).toBe(true);
    expect(isChipFocused({ ...first, rowIndex: 1 })).toBe(false);
    expect(isChipFocused({ ...first, instrumentIndex: 1 })).toBe(false);
    expect(isChipFocused({ ...first, isFocusedOnOpen: false })).toBe(false);
  });
});
