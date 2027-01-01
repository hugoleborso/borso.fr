import { describe, expect, it } from 'vitest';
import { describeChartCard } from './song-chart-card.core';

// @FollowsBlueprint test-pure-unit
describe('describeChartCard', () => {
  const FIRST_OF_TWO = {
    chartKind: 'chordpro',
    index: 0,
    cardCount: 2,
    isReadingPdf: false,
    isUploading: false,
  };

  it('offers to move the first of two charts down only, and the last up only', () => {
    expect(describeChartCard(FIRST_OF_TWO)).toEqual({
      isBusy: false,
      isChartChosen: true,
      isChordText: true,
      canMoveUp: false,
      canMoveDown: true,
    });
    expect(describeChartCard({ ...FIRST_OF_TWO, index: 1 })).toMatchObject({
      canMoveUp: true,
      canMoveDown: false,
    });
  });

  it('tells a photo from typed chords, and an empty card from both', () => {
    expect(describeChartCard({ ...FIRST_OF_TWO, chartKind: 'image' })).toMatchObject({
      isChartChosen: true,
      isChordText: false,
    });
    expect(describeChartCard({ ...FIRST_OF_TWO, chartKind: 'none' }).isChartChosen).toBe(false);
  });

  it('is busy while a PDF is read or a file is sent', () => {
    expect(describeChartCard({ ...FIRST_OF_TWO, isReadingPdf: true }).isBusy).toBe(true);
    expect(describeChartCard({ ...FIRST_OF_TWO, isUploading: true }).isBusy).toBe(true);
  });
});
