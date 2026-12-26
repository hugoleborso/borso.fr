import type { BoardFilter, BoardSlider } from '@domain/board.types';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import {
  buildBars,
  buildBubbles,
  buildCrossing,
  buildLight,
  buildLine,
  buildNumber,
  buildShares,
  buildText,
} from '../../../../test/board-content-utils';
import { buildBoardData } from '../../../../test/board-data-utils';
import '../../i18n/i18n.setup';
import {
  composeComponentTitle,
  describeAbsence,
  describeBubbleSize,
  describeDimension,
  describeFigure,
  describeLight,
  describeMeasure,
  describePosition,
  describeShare,
  describeValueGroup,
  listValueNames,
} from './board-wording.core';

const DATA = buildBoardData();

function titleFiltered(...filters: readonly BoardFilter[]): string {
  return composeComponentTitle(buildNumber({ title: '', filters }), DATA, i18next.t);
}

// @FollowsBlueprint test-pure-unit
describe('composeComponentTitle', () => {
  it('keeps the title its author wrote', () => {
    expect(composeComponentTitle(buildBars({ title: 'Qui bosse' }), DATA, i18next.t)).toBe(
      'Qui bosse',
    );
  });

  it('leaves a text without a title, because it speaks for itself', () => {
    expect(composeComponentTitle(buildText(), DATA, i18next.t)).toBe('');
  });

  it.each([
    [buildNumber({ title: '' }), 'Points'],
    [buildLight(), "Part de l'objectif"],
    [buildShares(), 'Points par limite'],
    [buildBars(), 'Points par daron'],
    [buildBars({ color: 'task' }), 'Points par daron et par tâche'],
    [buildLine(), 'Points par jour et par daron, cumul'],
    [buildLine({ color: null, isCumulative: false, x: 'hour' }), 'Points par heure'],
    [buildBubbles(), 'Jours actifs et points par daron'],
    [buildCrossing({ y: 'proposer' }), 'Réussites par heure et par auteur de tâche'],
    [
      buildCrossing({ kind: 'bars-3d', x: 'weekday' }),
      'Réussites par jour de la semaine et par daron',
    ],
  ])('names what $kind shows', (component, title) => {
    expect(composeComponentTitle(component, DATA, i18next.t)).toBe(title);
  });

  it.each([
    ['day', '2027-01-24', '24 janvier'],
    ['weekday', '6', 'samedi'],
    ['hour', '18', '18\u{202F}h'],
    ['member', 'pantoufle', 'Pantoufle'],
    ['task', 'garage', 'Trier le garage'],
    ['limit', 'weekly', 'chaque semaine'],
    ['proof', 'with', 'avec photo'],
    ['proof', 'without', 'sans photo'],
    ['proposer', 'pantoufle', 'tâches de Pantoufle'],
  ] as const)('says that it keeps one %s, %s', (dimension, value, name) => {
    expect(titleFiltered({ dimension, values: [value] })).toBe(`Points, ${name}`);
  });

  it('names the first value of a filter that keeps several, and counts the others', () => {
    expect(
      titleFiltered(
        { dimension: 'member', values: ['moustache', 'pantoufle'] },
        { dimension: 'weekday', values: ['5', '6', '7'] },
      ),
    ).toBe('Points, Moustache et 1 autre, vendredi et 2 autres');
  });

  it('leaves out a value nothing names any more', () => {
    expect(
      titleFiltered(
        { dimension: 'member', values: ['gone'] },
        { dimension: 'task', values: ['gone', 'garage'] },
        { dimension: 'limit', values: ['gone'] },
      ),
    ).toBe('Points, Trier le garage');
  });
});

describe('describeFigure', () => {
  it('writes a number the French way', () => {
    expect(describeFigure('points', 12_345, i18next.t)).toBe('12\u{202F}345');
    expect(describeFigure('points-per-success', 14.5, i18next.t)).toBe('14,5');
    expect(describeFigure('goal-share', 52, i18next.t)).toBe('52\u{A0}%');
  });

  it('says that nobody has a goal, rather than 0 %', () => {
    expect(describeFigure('goal-share', null, i18next.t)).toBe('Sans objectif');
  });
});

describe('describeLight', () => {
  it('says the text of its state, then the value beside its condition', () => {
    expect(describeLight(buildLight(), { value: 52, isOn: true }, i18next.t)).toEqual({
      label: 'Mi-chemin',
      detail: '52\u{A0}% (≥\u{A0}50\u{A0}%)',
    });
    const light = buildLight({ measure: 'points', comparison: '<=', threshold: 10.5 });
    expect(describeLight(light, { value: 12, isOn: false }, i18next.t)).toEqual({
      label: 'Pas encore',
      detail: '12 (≤\u{A0}10,5)',
    });
  });

  it('says that nobody has a goal in the place of its text', () => {
    expect(describeLight(buildLight(), { value: null, isOn: false }, i18next.t)).toEqual({
      label: 'Sans objectif',
      detail: '',
    });
  });
});

describe('listValueNames', () => {
  it.each([
    ['day', '2027-01-05', ['5 janvier', '5']],
    ['weekday', '3', ['Mercredi', 'Mer.', 'M']],
    ['hour', '9', ['9\u{202F}h', '9']],
    ['member', 'pantoufle', ['Pantoufle']],
    ['limit', 'daily', ['Chaque jour']],
    ['proof', 'with', ['Avec photo']],
    ['task', 'gone', ['']],
  ] as const)(
    'names a value of %s, from the longest to the shortest',
    (dimension, value, names) => {
      expect(listValueNames(dimension, value, DATA, i18next.t)).toEqual(names);
    },
  );
});

describe('describeValueGroup', () => {
  it('names a value, or the others together', () => {
    const group = { color: '1', values: ['garage'], weight: 1 } as const;
    expect(describeValueGroup('task', group, DATA, i18next.t)).toBe('Trier le garage');
    const wednesday = { color: '1', values: ['3'], weight: 1 } as const;
    expect(describeValueGroup('weekday', wednesday, DATA, i18next.t)).toBe('Mercredi');
    const others = { color: 'other', values: ['garage', 'bedtime'], weight: 1 } as const;
    expect(describeValueGroup('task', others, DATA, i18next.t)).toBe('Autres');
  });
});

describe('describeShare', () => {
  it('writes a share of the whole, rounded', () => {
    expect(describeShare(2, 3)).toBe('67\u{A0}%');
  });
});

describe('describeAbsence', () => {
  it('says why there is no chart', () => {
    expect(describeAbsence('no-success', i18next.t)).toBe('Aucune réussite');
    expect(describeAbsence('no-goal', i18next.t)).toBe('Sans objectif');
  });
});

describe('describeMeasure', () => {
  it('names the axes and the size of the bubbles', () => {
    expect(describeMeasure('active-days', i18next.t)).toBe('Jours actifs');
    expect(describeBubbleSize('active-days', i18next.t)).toBe('taille : jours actifs');
  });
});

describe('describeDimension', () => {
  it('names a column of the values', () => {
    expect(describeDimension('weekday', i18next.t)).toBe('Jour de la semaine');
  });
});

function writePosition({ dimension, mode }: BoardSlider, value: string): string {
  return describePosition({ dimension, mode }, value, DATA, i18next.t);
}

describe('describePosition', () => {
  it('says how far a slider has gone, or the one value it shows', () => {
    const day = '2027-01-24';
    expect(writePosition({ dimension: 'day', mode: 'until' }, day)).toBe("Jusqu'au 24 janvier");
    expect(writePosition({ dimension: 'hour', mode: 'until' }, '14')).toMatch(/^Jusqu'à 14\sh$/u);
    expect(writePosition({ dimension: 'day', mode: 'only' }, day)).toBe('24 janvier');
    expect(writePosition({ dimension: 'member', mode: 'only' }, 'moustache')).toBe('Moustache');
  });
});
