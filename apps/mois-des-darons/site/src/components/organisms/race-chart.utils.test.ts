import { describe, expect, it } from 'vitest';
import {
  isFollowingPointer,
  listGridValues,
  placeDay,
  placeLabels,
  readPlot,
  selectLineRole,
  selectNearestRival,
  selectScaleTop,
  traceLine,
} from './race-chart.utils';

function buildRace(pointsByPseudo: Readonly<Record<string, readonly number[]>>) {
  return {
    days: ['2027-01-01', '2027-01-02', '2027-01-03'],
    lines: Object.entries(pointsByPseudo).map(([pseudo, points]) => ({
      memberId: pseudo,
      pseudo,
      cumulativePoints: [...points],
    })),
  };
}

const RACE = buildRace({ Moustache: [0, 40, 80], Perceuse: [10, 20, 78], Bricole: [0, 0, 5] });
const PLOT = { left: 100, top: 50, width: 200, height: 400 };

// @FollowsBlueprint test-pure-unit
describe('selectScaleTop', () => {
  it.each([
    [80, 80],
    [100, 100],
    [101, 150],
    [212, 250],
    [451, 500],
    [7, 7],
    [0, 1],
  ])('rounds a best score of %i up to %i', (best, top) => {
    expect(selectScaleTop(buildRace({ Moustache: [best] }))).toBe(top);
  });

  it('holds with nobody in the race', () => {
    expect(selectScaleTop(buildRace({}))).toBe(1);
  });
});

describe('listGridValues', () => {
  it('draws the middle and the top, and no half point', () => {
    expect(listGridValues(400)).toEqual([200, 400]);
    expect(listGridValues(1)).toEqual([1]);
  });
});

describe('traceLine', () => {
  it('goes from the first day on the left to the last on the right', () => {
    expect(traceLine([0, 40, 80], 100)).toBe('0,100 50,60 100,20');
  });

  it('puts the only day of the race beside the labels', () => {
    expect(placeDay(0, 1)).toBe(100);
    expect(placeDay(0, 2)).toBe(0);
  });
});

describe('placeLabels', () => {
  it('names the members in the order of the day and keeps two close labels apart', () => {
    const labels = placeLabels(RACE, 2, 100, []);
    expect(labels.map((label) => label.pseudo)).toEqual(['Moustache', 'Perceuse', 'Bricole']);
    expect(labels.map((label) => label.points)).toEqual([80, 78, 5]);
    expect(labels.map((label) => label.markTop)).toEqual([20, 22, 95]);
    expect(labels.map((label) => label.labelTop)).toEqual([20, 27, 95]);
  });

  it('ranks the labels by the day shown, whatever the order of the lines', () => {
    const late = buildRace({ Bricole: [5], Perceuse: [78], Moustache: [80] });
    const labels = placeLabels(late, 0, 100, []);
    expect(labels.map((label) => label.pseudo)).toEqual(['Moustache', 'Perceuse', 'Bricole']);
  });

  it('lifts equal labels off the bottom of the plot', () => {
    const tied = buildRace({ Moustache: [0], Perceuse: [0], Bricole: [0] });
    expect(placeLabels(tied, 0, 100, []).map((label) => label.labelTop)).toEqual([86, 93, 100]);
  });

  it('names eight members, and always the ones asked for', () => {
    const crowd = buildRace(
      Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`m${index}`, [100 - index]])),
    );
    expect(placeLabels(crowd, 0, 100, [null])).toHaveLength(8);
    expect(placeLabels(crowd, 0, 100, ['m11', 'm0']).map((label) => label.pseudo)).toEqual([
      'm0',
      'm1',
      'm2',
      'm3',
      'm4',
      'm5',
      'm6',
      'm7',
      'm11',
    ]);
  });

  it('counts no point for a day the race does not hold', () => {
    expect(placeLabels(RACE, 9, 100, [])[0]?.points).toBe(0);
  });
});

describe('readPlot', () => {
  it('reads the nearest day and the height under the finger', () => {
    expect(readPlot(PLOT, { clientX: 210, clientY: 150 }, 3)).toEqual({ dayIndex: 1, top: 25 });
  });

  it('stays on the first and the last day beyond the plot', () => {
    expect(readPlot(PLOT, { clientX: 0, clientY: 50 }, 3).dayIndex).toBe(0);
    expect(readPlot(PLOT, { clientX: 900, clientY: 50 }, 3).dayIndex).toBe(2);
  });
});

describe('isFollowingPointer', () => {
  const pressed = { clientX: 200, clientY: 300 };

  it.each([
    ['to the right', { clientX: 211, clientY: 310 }, true],
    ['to the left', { clientX: 189, clientY: 290 }, true],
    ['down, as a page scrolls', { clientX: 210, clientY: 311 }, false],
    ['as far across as down', { clientX: 210, clientY: 310 }, false],
  ])('reads a finger that goes %s', (_way, spot, isAcross) => {
    expect(isFollowingPointer(pressed, spot)).toBe(isAcross);
  });

  it('follows a pointer that hovers without pressing', () => {
    expect(isFollowingPointer(null, pressed)).toBe(true);
  });
});

describe('selectNearestRival', () => {
  it('picks the closest line above or below, never the own one', () => {
    expect(selectNearestRival(RACE, { dayIndex: 2, top: 21 }, 100, 'Moustache')).toBe('Perceuse');
    expect(selectNearestRival(RACE, { dayIndex: 2, top: 90 }, 100, 'Moustache')).toBe('Bricole');
    expect(selectNearestRival(RACE, { dayIndex: 2, top: 100 }, 100, 'Moustache')).toBe('Bricole');
  });

  it('weighs the distance and not the height, on both sides of the finger', () => {
    const race = buildRace({ Moustache: [90], Perceuse: [60], Bricole: [10] });
    expect(selectNearestRival(race, { dayIndex: 0, top: 50 }, 100, 'Pantoufle')).toBe('Perceuse');
    expect(selectNearestRival(race, { dayIndex: 0, top: 80 }, 100, 'Pantoufle')).toBe('Bricole');
    expect(selectNearestRival(race, { dayIndex: 0, top: 0 }, 100, 'Pantoufle')).toBe('Moustache');
  });

  it('picks nobody when the member runs alone', () => {
    const alone = buildRace({ Moustache: [10] });
    expect(selectNearestRival(alone, { dayIndex: 0, top: 0 }, 100, 'Moustache')).toBeNull();
  });
});

describe('selectLineRole', () => {
  it('sets the own line and the followed rival apart from the others', () => {
    expect(selectLineRole('m1', 'm1', 'm1')).toBe('own');
    expect(selectLineRole('m2', 'm1', 'm2')).toBe('rival');
    expect(selectLineRole('m3', 'm1', 'm2')).toBe('other');
  });
});
