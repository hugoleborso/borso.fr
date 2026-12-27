import { UNPLACED_GEAR } from '@domain/stage-plot.core';
import { describe, expect, it } from 'vitest';
import {
  findConsoleNote,
  findSelectedItem,
  formatChannelSheet,
  formatChannels,
  formatItemDetail,
  isCableItem,
  isStagedGear,
  keepHolderOfTile,
  listBandGear,
  listChannelRows,
  listConnectedItems,
  listHolderTiles,
  listStageLabels,
  listStageRows,
  selectStageFocus,
  selectStageScenery,
  type StageGearItem,
} from './gear-stage.core';

const LEA = { id: 'lea', firstName: 'Léa', color: 'plum' };
const MARC = { id: 'marc', firstName: 'Marc', color: 'moss' };

function gear(
  id: string,
  position: number,
  fields: Partial<StageGearItem & { note: string | null }> = {},
): StageGearItem & { note: string | null } {
  return {
    ...UNPLACED_GEAR,
    id,
    label: `Item ${id}`,
    status: 'to_find',
    memberId: null,
    position,
    ...fields,
  };
}

const MIC = gear('mic', 1, {
  stageObject: 'lead-voice-mic',
  model: 'Dynamic mic',
  status: 'have',
  memberId: 'lea',
  isInstalled: true,
});
const STAND = gear('stand', 2, {
  stageObject: 'lead-voice-mic-stand',
  status: 'have',
  memberId: 'lea',
});
const CABLE = gear('cable', 3, { stageObject: 'cable-3', model: 'XLR cable' });
const CONSOLE_ITEM = gear('console', 4, {
  stageObject: 'console',
  status: 'asked_of_venue',
  note: 'Channel 5 is dead.',
});
const LIGHTS = gear('lights', 5, { stageObject: 'stage-lights', status: 'asked_of_venue' });
const SPARES = gear('spares', 0, { status: 'have', memberId: 'lea' });
const ITEMS = [MIC, STAND, CABLE, CONSOLE_ITEM, LIGHTS, SPARES];
const NO_FOCUS = { selected: null, filtered: null };

describe('isStagedGear', () => {
  it('needs one item on the stage', () => {
    expect(isStagedGear([SPARES])).toBe(false);
    expect(isStagedGear([SPARES, MIC])).toBe(true);
  });
});

describe('listBandGear', () => {
  it('leaves out what is fixed to the venue', () => {
    expect(listBandGear(ITEMS)).toEqual([MIC, STAND, CABLE, CONSOLE_ITEM, SPARES]);
  });
});

describe('listHolderTiles', () => {
  it('counts each member, then the venue, then nobody', () => {
    const tiles = listHolderTiles(ITEMS, [LEA, MARC]);
    expect(
      tiles.map((tile) => [tile.holderKey, tile.member, tile.installedCount, tile.totalCount]),
    ).toEqual([
      ['lea', LEA, 1, 3],
      ['marc', MARC, 0, 0],
      ['asked_of_venue', null, 0, 1],
      ['to_find', null, 0, 1],
    ]);
    expect(tiles[0]?.installedPercent).toBeCloseTo(33.33);
    expect(tiles[1]?.installedPercent).toBe(0);
  });
});

describe('keepHolderOfTile', () => {
  it('filters by a holder only while its tile is shown', () => {
    const tiles = listHolderTiles(ITEMS, [LEA]);
    expect(keepHolderOfTile(tiles, 'lea')).toBe('lea');
    expect(keepHolderOfTile(tiles, 'marc')).toBeNull();
    expect(keepHolderOfTile(tiles, null)).toBeNull();
  });
});

describe('listStageRows', () => {
  it('lists everything in order', () => {
    expect(listStageRows(ITEMS, { holderKey: null, isInstalledHidden: false })).toEqual([
      SPARES,
      MIC,
      STAND,
      CABLE,
      CONSOLE_ITEM,
    ]);
  });

  it('keeps one holder, and hides what is installed', () => {
    expect(listStageRows(ITEMS, { holderKey: 'lea', isInstalledHidden: false })).toEqual([
      SPARES,
      MIC,
      STAND,
    ]);
    expect(listStageRows(ITEMS, { holderKey: 'lea', isInstalledHidden: true })).toEqual([
      SPARES,
      STAND,
    ]);
  });

  it('settles equal positions by id', () => {
    const scope = { holderKey: null, isInstalledHidden: false };
    expect(listStageRows([gear('b', 1), gear('a', 1)], scope).map((item) => item.id)).toEqual([
      'a',
      'b',
    ]);
  });
});

describe('findSelectedItem', () => {
  it('finds an item by its id or by its place on the stage', () => {
    expect(findSelectedItem(ITEMS, 'mic')).toBe(MIC);
    expect(findSelectedItem(ITEMS, 'lead-voice-mic')).toBe(MIC);
    expect(findSelectedItem(ITEMS, 'guitar')).toBeNull();
  });

  it('selects nothing without a key, even beside an item off the stage', () => {
    expect(findSelectedItem(ITEMS, null)).toBeNull();
  });
});

describe('listConnectedItems', () => {
  it('lists the items wired to one, in wiring order', () => {
    expect(listConnectedItems(ITEMS, 'lead-voice-mic')).toEqual([CABLE, STAND]);
    expect(listConnectedItems(ITEMS, null)).toEqual([]);
  });
});

describe('selectStageFocus', () => {
  it('puts the open item before the picked holder', () => {
    expect(selectStageFocus(ITEMS, MIC, 'lea')).toEqual({
      selected: 'lead-voice-mic',
      filtered: null,
    });
  });

  it('gathers what a holder has on the stage, installed or not', () => {
    expect(selectStageFocus(ITEMS, null, 'lea')).toEqual({
      selected: null,
      filtered: ['lead-voice-mic', 'lead-voice-mic-stand'],
    });
  });

  it('focuses on nothing by default', () => {
    expect(selectStageFocus(ITEMS, null, null)).toEqual(NO_FOCUS);
  });
});

describe('selectStageScenery', () => {
  const layers = { cables: true, names: true, musicians: false };

  it('lights the cables of the selected object', () => {
    expect(selectStageScenery([], { selected: 'console', filtered: null }, layers)).toMatchObject({
      selected: 'console',
      areCablesShown: true,
      areMusiciansShown: false,
    });
    expect(
      selectStageScenery([], { selected: 'lead-voice-mic', filtered: null }, layers).litObjects,
    ).toEqual(['cable-3']);
    expect(
      selectStageScenery([], { selected: 'console', filtered: null }, layers).litObjects,
    ).toEqual(expect.arrayContaining(['cable-1', 'cable-3', 'cable-a1', 'cable-m2']));
  });

  it('lights what the holder brings, or every cable without a focus', () => {
    const hiddenCables = { ...layers, cables: false };
    expect(selectStageScenery([], { selected: null, filtered: ['cable-1'] }, hiddenCables)).toEqual(
      {
        selected: null,
        litObjects: ['cable-1'],
        listedObjects: [],
        areCablesShown: false,
        areMusiciansShown: false,
      },
    );
    expect(selectStageScenery([], NO_FOCUS, layers).litObjects).toBeNull();
  });

  it('lists the stage objects the gear items stand for', () => {
    const standAndLoose = [gear('stand', 1, { stageObject: 'guitar-stand' }), gear('loose', 2)];
    expect(selectStageScenery(standAndLoose, NO_FOCUS, layers).listedObjects).toEqual([
      'guitar-stand',
    ]);
  });
});

describe('listStageLabels', () => {
  it('names the main objects, the voices first', () => {
    expect(listStageLabels(ITEMS, NO_FOCUS, true)).toEqual([
      {
        stageObject: 'lead-voice-mic',
        text: 'Item mic',
        channels: '3',
        tone: 'installed',
        isPinned: false,
      },
      {
        stageObject: 'console',
        text: 'Item console',
        channels: '',
        tone: 'plain',
        isPinned: false,
      },
    ]);
  });

  it('keeps the selected name when the names are off', () => {
    expect(listStageLabels(ITEMS, { selected: 'cable-3', filtered: null }, false)).toEqual([
      { stageObject: 'cable-3', text: 'Item cable', channels: '3', tone: 'picked', isPinned: true },
    ]);
    expect(listStageLabels(ITEMS, NO_FOCUS, false)).toEqual([]);
  });

  it('puts what the holder brings first, once each', () => {
    const focus = { selected: null, filtered: ['lead-voice-mic-stand', 'lead-voice-mic'] } as const;
    expect(
      listStageLabels(ITEMS, focus, true).map((label) => [label.text, label.tone, label.isPinned]),
    ).toEqual([
      ['Item stand', 'picked', false],
      ['Item mic', 'picked', false],
      ['Item console', 'plain', false],
    ]);
  });

  it('names an object once when two items stand for it', () => {
    const twin = gear('twin', 9, { stageObject: 'console' });
    expect(listStageLabels([CONSOLE_ITEM, twin], NO_FOCUS, true)).toHaveLength(1);
  });
});

describe('listChannelRows', () => {
  it('gives the item behind each channel, once', () => {
    const twin = gear('twin', 9, { stageObject: 'lead-voice-mic' });
    expect(listChannelRows([...ITEMS, twin])).toEqual([
      { channel: '3', kind: 'input', itemId: 'mic', label: 'Item mic', model: 'Dynamic mic' },
    ]);
  });
});

describe('findConsoleNote', () => {
  it('reads the note of the console', () => {
    expect(findConsoleNote(ITEMS)).toBe('Channel 5 is dead.');
    expect(findConsoleNote([MIC])).toBeNull();
  });
});

describe('formatItemDetail', () => {
  it('joins the channel and the model', () => {
    expect(formatItemDetail(MIC)).toBe('3 · Dynamic mic');
    expect(formatItemDetail(CABLE)).toBe('XLR cable');
    expect(formatItemDetail(SPARES)).toBe('');
  });

  it('joins two channels', () => {
    expect(formatChannels('keyboard')).toBe('A1 · A2');
    expect(formatChannels(null)).toBe('');
    expect(isCableItem('cable-3')).toBe(true);
    expect(isCableItem('console')).toBe(false);
  });
});

describe('formatChannelSheet', () => {
  const rows = [
    { channel: '1', kind: 'input', itemId: 'a', label: 'Guitar amp mic', model: 'SM57' },
    { channel: 'M1', kind: 'output', itemId: 'b', label: 'Centre monitor', model: null },
  ] as const;

  it('writes the heading, a blank line, then one line per channel with its model', () => {
    expect(formatChannelSheet({ heading: 'Channels · Gig', note: null, rows })).toBe(
      'Channels · Gig\n\n1 · Guitar amp mic (SM57)\nM1 · Centre monitor',
    );
  });

  it('puts the console note under the heading', () => {
    expect(formatChannelSheet({ heading: 'Channels', note: 'Bring XLR', rows: [] })).toBe(
      'Channels\nBring XLR\n',
    );
  });
});
