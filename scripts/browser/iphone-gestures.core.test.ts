import { describe, expect, it } from 'vitest';
import { buildDrag, buildPinch, HELD_DRAG_MILLISECONDS } from './iphone-gestures.core.ts';

const SCREEN = { width: 400, height: 800 };
const TOUCH = { type: 'pointer', parameters: { pointerType: 'touch' } };

function listFingerMoves(scale: number, x: number): object[] {
  return buildPinch(SCREEN, { scale, center: { x, y: 25 } }).map(({ actions }) =>
    actions.flatMap((action) => (action.type === 'pointerMove' ? [[action.x, action.y]] : [])),
  );
}

describe('buildDrag', () => {
  it('moves one finger between two points given in percent of the screen, and lifts it moving', () => {
    const drag = { from: { x: 50, y: 30 }, to: { x: 25, y: 80 }, isHeld: false };

    expect(buildDrag(SCREEN, drag)).toEqual([
      {
        ...TOUCH,
        id: 'finger',
        actions: [
          { type: 'pointerMove', duration: 0, x: 200, y: 240 },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 100 },
          { type: 'pointerMove', duration: 300, x: 100, y: 640 },
          { type: 'pause', duration: 0 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
  });

  it('keeps the finger down at the end of a held drag', () => {
    const drag = { from: { x: 50, y: 30 }, to: { x: 50, y: 80 }, isHeld: true };

    expect(buildDrag(SCREEN, drag)[0]?.actions).toContainEqual({
      type: 'pause',
      duration: HELD_DRAG_MILLISECONDS,
    });
  });
});

describe('buildPinch', () => {
  it('spreads two fingers to zoom in, by the scale asked', () => {
    expect(listFingerMoves(2, 50)).toEqual([
      [
        [120, 200],
        [40, 200],
      ],
      [
        [280, 200],
        [360, 200],
      ],
    ]);
  });

  it('brings two fingers together to zoom out, by the scale asked', () => {
    expect(listFingerMoves(0.5, 50)).toEqual([
      [
        [40, 200],
        [120, 200],
      ],
      [
        [360, 200],
        [280, 200],
      ],
    ]);
  });

  it('keeps both fingers on the screen when the center is near its right edge', () => {
    expect(listFingerMoves(2, 75)).toEqual([
      [
        [260, 200],
        [220, 200],
      ],
      [
        [340, 200],
        [380, 200],
      ],
    ]);
  });

  it('moves both fingers at once, still before they lift', () => {
    const fingers = buildPinch(SCREEN, { scale: 2, center: { x: 50, y: 25 } });

    expect(fingers).toMatchObject([
      { ...TOUCH, id: 'left-finger' },
      { ...TOUCH, id: 'right-finger' },
    ]);
    expect(
      fingers.map(({ actions }) =>
        actions.map((action) => ('duration' in action ? action.duration : 0)),
      ),
    ).toEqual([
      [0, 0, 100, 600, 200, 0],
      [0, 0, 100, 600, 200, 0],
    ]);
  });
});
