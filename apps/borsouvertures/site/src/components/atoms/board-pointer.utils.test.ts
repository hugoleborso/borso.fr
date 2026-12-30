import { describe, expect, it } from 'vitest';
import {
  isDragDue,
  isMainPress,
  isTrailingClick,
  locateAimedSquare,
  locateCell,
  locateSquare,
  locateSquareCentre,
  measureShift,
  placeOnSquare,
  selectBoardAim,
  selectBoardTap,
} from './board-pointer.utils';

const BOX = { left: 10, top: 20, width: 800 };

// @FollowsBlueprint test-pure-unit
describe('the square under a point', () => {
  it('names the square from each side of the board', () => {
    expect(locateSquare({ x: 11, y: 21 }, BOX, 'white')).toBe('a8');
    expect(locateSquare({ x: 460, y: 770 }, BOX, 'white')).toBe('e1');
    expect(locateSquare({ x: 11, y: 21 }, BOX, 'black')).toBe('h1');
    expect(locateSquare({ x: 460, y: 770 }, BOX, 'black')).toBe('d8');
  });

  it('gives a point just outside the board the edge square, and a far one nothing', () => {
    expect(locateSquare({ x: -40, y: 820 }, BOX, 'white')).toBe('a1');
    expect(locateSquare({ x: -40, y: 870 }, BOX, 'white')).toBe('a1');
    expect(locateSquare({ x: 860, y: -30 }, BOX, 'white')).toBe('h8');
    expect(locateSquare({ x: -41, y: 100 }, BOX, 'white')).toBeNull();
    expect(locateSquare({ x: 861, y: 100 }, BOX, 'white')).toBeNull();
    expect(locateSquare({ x: 100, y: 871 }, BOX, 'white')).toBeNull();
  });

  it('gives the cell and the centre of a square', () => {
    expect(locateCell('c2', 'white')).toEqual({ column: 2, row: 6 });
    expect(locateCell('c2', 'black')).toEqual({ column: 5, row: 1 });
    expect(locateSquareCentre('a8', BOX, 'white')).toEqual({ x: 60, y: 70 });
    expect(locateSquareCentre('c2', BOX, 'black')).toEqual({ x: 560, y: 170 });
    expect(placeOnSquare('c2', 'white')).toEqual({ left: '25%', top: '75%' });
  });
});

describe('the square a drop aims at', () => {
  it('keeps the square under the point when it is a target', () => {
    expect(locateAimedSquare({ x: 109, y: 60 }, BOX, 'white', ['b8', 'a8'])).toBe('a8');
  });

  it('forgives a miss of a fifth of a square around a target', () => {
    expect(locateAimedSquare({ x: 91, y: 60 }, BOX, 'white', ['b8'])).toBe('b8');
    expect(locateAimedSquare({ x: 229, y: 60 }, BOX, 'white', ['b8'])).toBe('b8');
    expect(locateAimedSquare({ x: 150, y: 139 }, BOX, 'white', ['b8'])).toBe('b8');
    expect(locateAimedSquare({ x: 150, y: 101 }, BOX, 'white', ['b7'])).toBe('b7');
  });

  it('stays on the square under the point beyond that miss', () => {
    expect(locateAimedSquare({ x: 89, y: 60 }, BOX, 'white', ['b8'])).toBe('a8');
    expect(locateAimedSquare({ x: 95, y: 135 }, BOX, 'white', ['b8'])).toBe('a7');
  });

  it('forgives a miss of exactly a fifth, and keeps the square under a point on a border', () => {
    expect(locateAimedSquare({ x: -10, y: 120 }, BOX, 'white', ['a8'])).toBe('a8');
    expect(locateAimedSquare({ x: 110, y: 60 }, BOX, 'white', ['a8', 'b8'])).toBe('b8');
  });

  it('takes the nearest of two targets', () => {
    expect(locateAimedSquare({ x: 95, y: 110 }, BOX, 'white', ['b8', 'a7'])).toBe('a7');
    expect(locateAimedSquare({ x: 105, y: 102 }, BOX, 'white', ['a7', 'b8'])).toBe('b8');
  });

  it('aims at nothing away from the board', () => {
    expect(locateAimedSquare({ x: -100, y: 60 }, BOX, 'white', ['a8'])).toBeNull();
  });

  it('halos a target only', () => {
    expect(selectBoardAim('e4', ['e3', 'e4'])).toBe('e4');
    expect(selectBoardAim('e5', ['e3', 'e4'])).toBeNull();
    expect(selectBoardAim(null, ['e3', 'e4'])).toBeNull();
  });
});

describe('a tap or a drag', () => {
  const start = { x: 100, y: 100 };

  function pressWith(pointerType: string) {
    return { start, square: 'a8', pointerType, wasSelected: false };
  }

  it('drags your own piece once a finger moved further than it trembles, and a mouse sooner', () => {
    expect(isDragDue(pressWith('touch'), { x: 108, y: 100 }, true)).toBe(false);
    expect(isDragDue(pressWith('touch'), { x: 100, y: 109 }, true)).toBe(true);
    expect(isDragDue(pressWith('mouse'), { x: 103, y: 100 }, true)).toBe(false);
    expect(isDragDue(pressWith('mouse'), { x: 97, y: 97 }, true)).toBe(true);
    expect(isDragDue(pressWith('mouse'), { x: 97, y: 97 }, false)).toBe(false);
    expect(measureShift(start, { x: 97, y: 104 })).toEqual({ x: -3, y: 4 });
  });

  it('follows the first finger and the main button only', () => {
    expect(isMainPress(true, 0)).toBe(true);
    expect(isMainPress(false, 0)).toBe(false);
    expect(isMainPress(true, 2)).toBe(false);
  });

  it('tells the click a release brings from a click of its own', () => {
    expect(isTrailingClick(1099, 1000)).toBe(true);
    expect(isTrailingClick(1100, 1000)).toBe(false);
  });
});

describe('selectBoardTap', () => {
  const atTheEdge = { x: 108, y: 60 };
  const press = { start: atTheEdge, square: 'a8', pointerType: 'touch', wasSelected: false };
  const release = {
    press,
    point: atTheEdge,
    box: BOX,
    orientation: 'white',
    selectedSquare: 'a8',
    isOwnPiece: true,
    aimedSquares: [],
  } as const;

  it('takes a release on the pressed square, or within the tremble, as a tap', () => {
    const tap = { square: 'a8', isChosenByThisPress: true };
    expect(selectBoardTap({ ...release, point: { x: 20, y: 30 } })).toEqual(tap);
    expect(selectBoardTap({ ...release, point: { x: 114, y: 60 } })).toEqual(tap);
    expect(selectBoardTap({ ...release, point: { x: 150, y: 60 } })).toBeNull();
    expect(selectBoardTap({ ...release, point: { x: 5000, y: 60 } })).toBeNull();
  });

  it('knows a piece this very press chose from one chosen before', () => {
    expect(
      selectBoardTap({ ...release, press: { ...press, wasSelected: true } })?.isChosenByThisPress,
    ).toBe(false);
    expect(selectBoardTap({ ...release, selectedSquare: 'e2' })?.isChosenByThisPress).toBe(false);
  });

  it('gives a tap beside a target to that target, unless it falls on your own piece', () => {
    const aimed = { ...release, aimedSquares: ['b8'] };
    expect(selectBoardTap({ ...aimed, isOwnPiece: false })).toEqual({
      square: 'b8',
      isChosenByThisPress: false,
    });
    expect(selectBoardTap(aimed)?.square).toBe('a8');
  });

  it('stays on the pressed square with no target near, even when a finger started off the board', () => {
    const isOwnPiece = false;
    expect(selectBoardTap({ ...release, isOwnPiece })?.square).toBe('a8');
    const farStart = { ...press, start: { x: -5000, y: 60 } };
    expect(
      selectBoardTap({ ...release, isOwnPiece, press: farStart, point: atTheEdge })?.square,
    ).toBe('a8');
  });
});
