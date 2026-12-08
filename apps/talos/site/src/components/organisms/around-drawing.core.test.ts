import { describe, expect, it } from 'vitest';
import {
  cutRoleLine,
  fadeColor,
  joinRoleLine,
  placeLabel,
  selectPickedId,
  selectLinkLook,
  selectNodeLook,
} from './around-drawing.core';

const NODE = { isCentre: false, isShown: false, isPicked: false, degree: 4 };

// @FollowsBlueprint test-pure-unit
describe('selectNodeLook', () => {
  it('draws the centre large and outlined, a shown neighbour mid-sized, the rest small and faded', () => {
    expect(selectNodeLook({ ...NODE, isCentre: true })).toEqual({
      radius: 7,
      opacity: 1,
      isOutlined: true,
    });
    expect(selectNodeLook({ ...NODE, isShown: true })).toEqual({
      radius: 4.5,
      opacity: 1,
      isOutlined: false,
    });
    expect(selectNodeLook({ ...NODE, isPicked: true })).toEqual({
      radius: 2.6,
      opacity: 0.16,
      isOutlined: true,
    });
  });
});

describe('selectLinkLook', () => {
  const shown = new Set(['alice']);

  it('draws the centre links to shown neighbours dark, a closed one dashed and lighter', () => {
    expect(
      selectLinkLook({ source: 'moi', target: 'alice', isClosed: false }, 'moi', shown),
    ).toEqual({ colorVariable: '--color-ink', opacity: 0.8, width: 1.6, dash: null });
    expect(
      selectLinkLook({ source: 'alice', target: 'moi', isClosed: true }, 'moi', shown),
    ).toEqual({
      colorVariable: '--color-ink-faint',
      opacity: 0.6,
      width: 1.6,
      dash: [3, 3],
    });
  });

  it('keeps every other link faint, a centre link to a neighbour left out included', () => {
    expect(
      selectLinkLook({ source: 'moi', target: 'bruno', isClosed: true }, 'moi', shown),
    ).toEqual({ colorVariable: '--color-ink', opacity: 0.08, width: 1.6, dash: null });
    expect(
      selectLinkLook({ source: 'alice', target: 'bruno', isClosed: false }, 'moi', shown),
    ).toEqual({ colorVariable: '--color-ink', opacity: 0.08, width: 0.6, dash: null });
    expect(
      selectLinkLook({ source: 'alice', target: 'moi', isClosed: false }, null, shown).width,
    ).toBe(0.6);
    expect(
      selectLinkLook(
        { source: 'alice', target: 'carole', isClosed: true },
        'moi',
        new Set(['alice', 'carole']),
      ),
    ).toEqual({ colorVariable: '--color-ink', opacity: 0.08, width: 0.6, dash: null });
  });
});

describe('placeLabel', () => {
  const anchor = { x: 100, y: 50 };

  it('puts the label of a side neighbour beside it, aligned away from the centre', () => {
    expect(placeLabel(anchor, { angle: 0 }, 4, 10, 1)).toEqual({ x: 109, y: 44, align: 'left' });
    const left = placeLabel(anchor, { angle: Math.PI }, 4, 10, 1);
    expect(left.x).toBeCloseTo(91);
    expect(left.align).toBe('right');
    const zoomed = placeLabel(anchor, { angle: Math.PI / 4 }, 4, 10, 2);
    expect(zoomed.x).toBeCloseTo(100 + Math.SQRT1_2 * 6.5);
    expect(zoomed.y).toBeCloseTo(50 + Math.SQRT1_2 * 6.5 - 6);
    expect(placeLabel(anchor, { angle: Math.acos(0.25) }, 4, 10, 1).align).toBe('left');
  });

  it('puts the label of the top neighbour above it and of the bottom one below', () => {
    expect(placeLabel(anchor, { angle: -Math.PI / 2 }, 4, 10, 2)).toEqual({
      x: 100,
      y: 22,
      align: 'center',
    });
    expect(placeLabel(anchor, { angle: Math.PI / 2 }, 4, 10, 2)).toEqual({
      x: 100,
      y: 55.5,
      align: 'center',
    });
  });
});

describe('cutRoleLine', () => {
  it('joins the role and the date line, cut past 34 characters, or 24 when crowded', () => {
    expect(cutRoleLine('ami·e', 'depuis 2019', 5)).toBe('ami·e · depuis 2019');
    expect(cutRoleLine('employeur', '', 5)).toBe('employeur');
    const long = 'sous sa responsabilité, employeur';
    expect(cutRoleLine(long, 'depuis 2019', 13)).toBe('sous sa responsabilité, employeur…');
    expect(cutRoleLine(long, '', 14)).toBe('sous sa responsabilité,…');
    expect(cutRoleLine('a'.repeat(34), '', 5)).toBe('a'.repeat(34));
  });
});

describe('the chip helpers', () => {
  it('joins a role and its date line, and drops a picked node that became the centre', () => {
    expect(joinRoleLine('employeur', 'depuis 2019')).toBe('employeur · depuis 2019');
    expect(joinRoleLine('employeur', '')).toBe('employeur');
    expect(selectPickedId('alice', 'moi')).toBe('alice');
    expect(selectPickedId('moi', 'moi')).toBeNull();
    expect(selectPickedId(null, 'moi')).toBeNull();
  });
});

describe('fadeColor', () => {
  it('adds an opacity to a hexadecimal or rgb colour, and leaves any other form alone', () => {
    expect(fadeColor('#1c1712', 0.08)).toBe('#1c171214');
    expect(fadeColor('#1C1712', 1)).toBe('#1C1712ff');
    expect(fadeColor('#000000', 0.02)).toBe('#00000005');
    expect(fadeColor('rgb(28, 23, 18)', 0.5)).toBe('rgba(28, 23, 18, 0.5)');
    expect(fadeColor('oklch(0.2 0.01 60)', 0.5)).toBe('oklch(0.2 0.01 60)');
  });
});
