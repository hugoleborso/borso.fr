import { describe, expect, it } from 'vitest';
import { describeGearStageBoard } from './gear-stage-board.core';

// @FollowsBlueprint test-pure-unit
describe('describeGearStageBoard', () => {
  const PHONE = {
    pickedTab: 'stage',
    isStageAlone: true,
    selectedItem: null,
    isCardOnlyFullScreen: false,
  } as const;
  const DESKTOP = { ...PHONE, isStageAlone: false };
  const AMP = { id: 'amp' };

  it('fills a phone with the stage alone', () => {
    expect(describeGearStageBoard(PHONE)).toEqual({
      tab: 'stage',
      layout: 'alone',
      isCardOnPage: false,
      isStageShown: true,
      isColumnShown: false,
      isFillingScreen: true,
      isFittingScreen: false,
    });
  });

  it.each(['gear', 'channels'] as const)(
    'fits the %s list on a phone, without the stage',
    (tab) => {
      expect(describeGearStageBoard({ ...PHONE, pickedTab: tab })).toEqual({
        tab,
        layout: 'alone',
        isCardOnPage: false,
        isStageShown: false,
        isColumnShown: true,
        isFillingScreen: false,
        isFittingScreen: true,
      });
    },
  );

  it.each(['stage', 'gear'] as const)(
    'draws the stage beside the gear list on a wide screen, from the %s tab',
    (pickedTab) => {
      expect(describeGearStageBoard({ ...DESKTOP, pickedTab })).toEqual({
        tab: 'gear',
        layout: 'beside',
        isCardOnPage: false,
        isStageShown: true,
        isColumnShown: true,
        isFillingScreen: false,
        isFittingScreen: false,
      });
    },
  );

  it('gives the channels the whole width of a wide screen', () => {
    expect(describeGearStageBoard({ ...DESKTOP, pickedTab: 'channels' })).toMatchObject({
      isStageShown: false,
      isFittingScreen: false,
    });
  });

  it('draws the stage with the card of a picked item, unless only the full screen shows it', () => {
    const picked = { ...PHONE, pickedTab: 'gear', selectedItem: AMP } as const;
    expect(describeGearStageBoard(picked)).toMatchObject({
      isCardOnPage: true,
      isStageShown: true,
      isFillingScreen: true,
    });
    expect(describeGearStageBoard({ ...picked, isCardOnlyFullScreen: true })).toMatchObject({
      isCardOnPage: false,
      isStageShown: false,
    });
  });
});
