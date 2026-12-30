import { describe, expect, it, vi } from 'vitest';
import {
  buildLabelFont,
  isOverlapping,
  joinRoleLine,
  layLabelLines,
  type MeasureText,
  measureLabelHeight,
  measureLabelWidth,
  wrapLabel,
} from './around-label.core';

const measureText: MeasureText = (text, part) => text.length * { title: 6, role: 5 }[part];
const HENRI = { title: 'Henri Blanc', role: 'l’a présenté·e', dateLine: 'depuis nov. 2024' };

// @FollowsBlueprint test-pure-unit
describe('wrapLabel', () => {
  it('keeps a label that fits on one line for the name and one for the role and its dates', () => {
    expect(wrapLabel(HENRI, 165, measureText)).toEqual({
      titleLines: ['Henri Blanc'],
      roleLines: ['l’a présenté·e · depuis nov. 2024'],
    });
  });

  it('puts the dates on their own line as soon as the role line is one pixel too wide', () => {
    expect(wrapLabel(HENRI, 164, measureText).roleLines).toEqual([
      'l’a présenté·e',
      'depuis nov. 2024',
    ]);
  });

  it('wraps a long name and a long role between words, without losing one', () => {
    expect(
      wrapLabel(
        {
          title: 'Alexandre-Emmanuel de Montgolfier Junior',
          role: 'sous sa responsabilité directe',
          dateLine: '',
        },
        130,
        measureText,
      ),
    ).toEqual({
      titleLines: ['Alexandre-Emmanuel de', 'Montgolfier Junior'],
      roleLines: ['sous sa responsabilité', 'directe'],
    });
  });

  it('splits a word wider than the room, one letter at least on each line', () => {
    const label = { title: 'Anticonstitution', role: 'x', dateLine: '' };
    expect(wrapLabel(label, 60, measureText).titleLines).toEqual(['Anticonsti', 'tution']);
    expect(wrapLabel({ ...label, title: 'abc' }, 0, measureText).titleLines).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it.each([0, 60])(
    'measures each letter of an endless word a few times, in a room of %i',
    (room) => {
      const LETTERS = 1_000;
      const HALVINGS = Math.ceil(Math.log2(LETTERS)) + 1;
      const measured = vi.fn(measureText);
      wrapLabel({ title: 'a'.repeat(LETTERS), role: '', dateLine: '' }, room, measured);
      expect(measured.mock.calls.length).toBeLessThan(LETTERS * HALVINGS + LETTERS);
    },
  );

  it('shortens a name past its fourth line, inside the same room, and keeps one of four lines', () => {
    const label = { title: 'Anna Bella Carla Diana', role: '', dateLine: '' };
    expect(wrapLabel(label, 30, measureText).titleLines).toEqual([
      'Anna',
      'Bella',
      'Carla',
      'Diana',
    ]);
    const { titleLines } = wrapLabel({ ...label, title: `${label.title} Emma` }, 30, measureText);
    expect(titleLines).toEqual(['Anna', 'Bella', 'Carla', 'Dian…']);
    expect(titleLines.every((line) => measureText(line, 'title') <= 30)).toBe(true);
  });

  it('ends a name with the ellipsis alone in a room no letter fits', () => {
    const label = { title: 'abcde', role: '', dateLine: '' };
    expect(wrapLabel(label, 0, measureText).titleLines).toEqual(['a', 'b', 'c', '…']);
  });

  it('drops a trailing parenthesis from the name, and draws no line for an empty role', () => {
    expect(
      wrapLabel(
        { title: 'Alice (Lili) Martin (amie de fac)', role: '', dateLine: '' },
        400,
        measureText,
      ),
    ).toEqual({ titleLines: ['Alice (Lili) Martin'], roleLines: [] });
  });
});

describe('the lines of a label', () => {
  const label = { titleLines: ['Marie-Christine', 'Vandenbroucke'], roleLines: ['ami·e', '2020'] };

  it('are laid under each other, the name first', () => {
    const lines = layLabelLines(label);
    expect(lines.map(({ part, text }) => [part, text])).toEqual([
      ['title', 'Marie-Christine'],
      ['title', 'Vandenbroucke'],
      ['role', 'ami·e'],
      ['role', '2020'],
    ]);
    [0, 12.65, 25.3, 37.95].forEach((top, index) => {
      expect(lines[index]?.top).toBeCloseTo(top);
    });
  });

  it('take the height of all of them and the width of the widest one', () => {
    expect(measureLabelHeight(label)).toBeCloseTo(50.6);
    expect(measureLabelWidth(label, measureText)).toBe(90);
    expect(measureLabelWidth({ titleLines: ['Al'], roleLines: ['employeur'] }, measureText)).toBe(
      45,
    );
  });
});

describe('isOverlapping', () => {
  const box = { left: 10, right: 50, top: 10, bottom: 30 };

  it('says that two labels share some room, whichever comes first', () => {
    const other = { left: 40, right: 90, top: 20, bottom: 60 };
    expect(isOverlapping(box, other)).toBe(true);
    expect(isOverlapping(other, box)).toBe(true);
  });

  it.each([
    ['right', { left: 50, right: 90, top: 10, bottom: 30 }],
    ['left', { left: 0, right: 10, top: 10, bottom: 30 }],
    ['below', { left: 10, right: 50, top: 30, bottom: 50 }],
    ['above', { left: 10, right: 50, top: 0, bottom: 10 }],
  ])('leaves alone a label that only touches it on the %s side', (_side, other) => {
    expect(isOverlapping(box, other)).toBe(false);
  });
});

describe('the words and the font of a label', () => {
  it('join a role and its dates, without a separator when one is missing', () => {
    expect(joinRoleLine('employeur', 'depuis 2019')).toBe('employeur · depuis 2019');
    expect(joinRoleLine('employeur', '')).toBe('employeur');
  });

  it('keep their size on the screen at any zoom', () => {
    expect(buildLabelFont('title', 1)).toMatch(/^600 11px 'Atkinson Hyperlegible Next'/);
    expect(buildLabelFont('role', 2)).toMatch(/^400 5.5px /);
  });
});
