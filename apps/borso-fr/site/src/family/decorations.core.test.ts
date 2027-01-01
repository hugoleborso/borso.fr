import { describe, expect, it } from 'vitest';
import {
  composeRainProperties,
  isSquishOver,
  listBurstProperties,
  listTitleWords,
} from './decorations.core';

function replayDraws(...draws: readonly number[]): () => number {
  const remaining = [...draws];
  return () => remaining.shift() ?? 0;
}

// @FollowsBlueprint test-pure-unit
describe('listTitleWords', () => {
  it('keeps each word whole and counts the spaces in the wave', () => {
    expect(listTitleWords('Ab c')).toEqual([
      {
        spaceBefore: '',
        letters: [
          { character: 'A', position: 0 },
          { character: 'b', position: 1 },
        ],
      },
      { spaceBefore: ' ', letters: [{ character: 'c', position: 3 }] },
    ]);
  });

  it('never cuts an emoji in two', () => {
    expect(listTitleWords('💩')[0]?.letters).toEqual([{ character: '💩', position: 0 }]);
  });
});

describe('isSquishOver', () => {
  it('ends with its own animation alone', () => {
    expect(isSquishOver('image-squish')).toBe(true);
    expect(isSquishOver('image-wobble')).toBe(false);
  });
});

describe('composeRainProperties', () => {
  it('starts at the smallest and quickest decoration', () => {
    expect(composeRainProperties(() => 0)).toEqual({
      '--left': '0%',
      '--size': '20px',
      '--fall-duration': '4s',
      '--fall-delay': '0s',
      '--spin': '0turn',
      '--sway-duration': '1s',
      '--sway': '0px',
    });
  });

  it('places a decoration in the middle of its fall, turning either way', () => {
    expect(composeRainProperties(() => 0.5)).toEqual({
      '--left': '50%',
      '--size': '32px',
      '--fall-duration': '6s',
      '--fall-delay': '-3s',
      '--spin': '1turn',
      '--sway-duration': '1.75s',
      '--sway': '15px',
    });
    expect(composeRainProperties(replayDraws(0, 0, 0, 0, 0.25, 0.75))['--spin']).toBe('-1.5turn');
  });
});

describe('listBurstProperties', () => {
  const TAP = { clientX: 12, clientY: 34 };

  it('throws fourteen pieces around the tap', () => {
    const pieces = listBurstProperties(TAP, () => 0);
    expect(pieces).toHaveLength(14);
    expect(pieces[0]).toEqual({
      '--x': '12px',
      '--y': '34px',
      '--size': '36px',
      '--dx': '80px',
      '--dy': '0px',
      '--spin': '-1turn',
    });
    expect(Number.parseFloat(pieces[7]?.['--dx'] ?? '')).toBeCloseTo(-80);
  });

  it('moves each piece off its even place and further out', () => {
    const [piece] = listBurstProperties(TAP, replayDraws(0.5, 0.5, 0.5));
    expect(Number.parseFloat(piece?.['--dx'] ?? '')).toBeCloseTo(Math.cos(0.2) * 140);
    expect(Number.parseFloat(piece?.['--dy'] ?? '')).toBeCloseTo(Math.sin(0.2) * 140);
    expect(piece?.['--spin']).toBe('1turn');
  });
});
