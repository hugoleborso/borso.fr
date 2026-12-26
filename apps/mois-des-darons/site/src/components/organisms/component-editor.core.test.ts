import type { BoardComponent, Dimension } from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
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
import {
  type ChartedComponent,
  findCumulativeChoice,
  findSliderMode,
  isKindAvailable,
  KIND_CHOICES,
  listEditorTabs,
  listSettingFields,
  listSizeChoices,
  listSliderOptions,
  readSliderValue,
  readThreshold,
  selectShownTab,
  writeThreshold,
} from './component-editor.core';

const NAMING = {
  nameMeasure: (measure: string) => `mesure ${measure}`,
  nameDimension: (dimension: string) => `dimension ${dimension}`,
  noColor: 'Aucune',
};

function outline(component: ChartedComponent) {
  return listSettingFields(component, NAMING).map(({ labelKey, value, options }) => [
    labelKey.replace('boards.field.', ''),
    value,
    options.length,
  ]);
}

function listPatches(component: ChartedComponent) {
  return listSettingFields(component, NAMING).map(({ options }) => options.at(-1));
}

const listOfferedKinds = (room: number) =>
  KIND_CHOICES.filter(({ kind }) => isKindAvailable(kind, room)).map(({ kind }) => kind);
const listTabs = (component: BoardComponent) =>
  listEditorTabs(component).map(({ tab, labelKey }) => [tab, labelKey]);

// @FollowsBlueprint test-pure-unit
describe('the kinds and the sizes offered', () => {
  it('offers with one free cell only what fits in one', () => {
    expect(listOfferedKinds(1)).toEqual(['text', 'number', 'light', 'shares']);
    expect(listOfferedKinds(2)).toHaveLength(9);
    expect(listOfferedKinds(0)).toEqual([]);
  });

  it('refuses a size the kind cannot take or the board cannot hold', () => {
    expect(listSizeChoices('bars', 3)).toEqual([
      { cells: 1, labelKey: 'boards.size.small', isDisabled: true },
      { cells: 2, labelKey: 'boards.size.medium', isDisabled: false },
      { cells: 4, labelKey: 'boards.size.large', isDisabled: true },
    ]);
    expect(listSizeChoices('text', 4).some(({ isDisabled }) => isDisabled)).toBe(false);
  });
});

describe('listSettingFields', () => {
  it('asks each kind what it draws', () => {
    expect(outline(buildNumber())).toEqual([['shown', 'points', 7]]);
    expect(outline(buildLight())).toEqual([['tested', 'goal-share', 7]]);
    expect(outline(buildShares())).toEqual([
      ['shares-by', 'limit', 8],
      ['size', 'points', 2],
    ]);
    expect(outline(buildBubbles())).toEqual([
      ['bubbles-by', 'member', 8],
      ['x', 'active-days', 7],
      ['y', 'points', 7],
      ['size', 'successes', 7],
    ]);
    expect(outline(buildCrossing())).toEqual([
      ['x', 'hour', 8],
      ['y', 'member', 8],
      ['color', 'successes', 7],
    ]);
    expect(outline(buildCrossing({ kind: 'bars-3d' })).at(-1)).toEqual(['height', 'successes', 7]);
  });

  it('offers a line only time in X', () => {
    expect(outline(buildLine())[0]).toEqual(['x', 'day', 3]);
    expect(outline(buildBars())[0]).toEqual(['x', 'member', 8]);
  });

  it('offers only the colours a chart can take, and none for a measure that does not add up', () => {
    const color = listSettingFields(buildBars({ x: 'member' }), NAMING).at(-1);
    expect(color?.value).toBe('');
    expect(color?.options.map(({ label }) => label)).toEqual([
      'Aucune',
      'dimension weekday',
      'dimension task',
      'dimension limit',
      'dimension proof',
      'dimension proposer',
    ]);
    expect(color?.options[0]?.patch).toEqual({ second: null });
    expect(color?.options.at(-1)?.patch).toEqual({ second: 'proposer' });
    expect(outline(buildLine({ color: 'member' })).at(-1)?.[1]).toBe('member');
    expect(outline(buildBars({ y: 'members' }))).toHaveLength(2);
  });

  it('writes each choice where the component reads it', () => {
    const last = { value: 'proposer', label: 'dimension proposer' };
    const measure = listSettingFields(buildNumber(), NAMING)[0]?.options.at(-1);
    expect(measure?.label).toBe(`mesure ${measure?.value}`);
    expect(measure?.patch).toEqual({ measure: measure?.value });
    expect(listPatches(buildCrossing())).toEqual([
      { ...last, patch: { by: 'proposer' } },
      { ...last, patch: { second: 'proposer' } },
      measure,
    ]);
    expect(listPatches(buildBubbles()).map((option) => option?.patch)).toEqual([
      { by: 'proposer' },
      { acrossMeasure: measure?.value },
      { measure: measure?.value },
      { sizeMeasure: measure?.value },
    ]);
  });
});

describe('findCumulativeChoice', () => {
  it('asks only the charts that run along time', () => {
    expect(findCumulativeChoice(buildLine({ isCumulative: true }))).toBe(true);
    expect(findCumulativeChoice(buildBars({ x: 'day' }))).toBe(false);
    expect(findCumulativeChoice(buildBars({ x: 'member' }))).toBeNull();
    expect(findCumulativeChoice(buildNumber())).toBeNull();
  });
});

describe('the threshold of a light', () => {
  it.each([
    ['50', 50],
    [' 12,5 ', 12.5],
    ['12.5', 12.5],
    ['0', 0],
    [String(INPUT_BOUNDS.lightThreshold.maximum), INPUT_BOUNDS.lightThreshold.maximum],
  ])('reads "%s"', (typed, threshold) => {
    expect(readThreshold(typed)).toBe(threshold);
  });

  it.each(['', '12,', '1,25', '-3', 'abc', '5 0', '1x', 'x1', '999999999999'])(
    'leaves "%s" unread',
    (typed) => {
      expect(readThreshold(typed)).toBeNull();
    },
  );

  it('is written with a comma', () => {
    expect(writeThreshold(12.5)).toBe('12,5');
  });
});

describe('the slider', () => {
  it('runs up to a moment when it can accumulate, and one by one otherwise', () => {
    const options = listSliderOptions(NAMING.nameDimension, 'Aucun');
    expect(options[0]).toEqual({ value: '', label: 'Aucun', patch: { slider: null } });
    const modeOf = (dimension: Dimension) =>
      options.find(({ value }) => value === dimension)?.patch.slider?.mode;
    expect([modeOf('day'), modeOf('hour'), modeOf('member')]).toEqual(['until', 'until', 'only']);
    expect(options.at(-1)?.label).toBe('dimension proposer');
  });

  it('offers a mode only where there are two', () => {
    const byDay = { slider: { dimension: 'day', mode: 'only' } } as const;
    expect(findSliderMode(byDay)).toEqual(byDay.slider);
    expect(findSliderMode({ slider: { dimension: 'task', mode: 'only' } })).toBeNull();
    expect(findSliderMode({ slider: null })).toBeNull();
    expect([readSliderValue(byDay), readSliderValue({ slider: null })]).toEqual(['day', '']);
  });
});

describe('the tabs of the editor', () => {
  it('counts the filters, and gives a text neither filter nor slider', () => {
    const filters = [{ dimension: 'member', values: ['m1'] }] as const;
    expect(listTabs(buildNumber())).toEqual([
      ['kind', 'boards.tab.kind'],
      ['data', 'boards.tab.data'],
      ['filters', 'boards.tab.filters'],
      ['slider', 'boards.tab.slider'],
    ]);
    expect(listEditorTabs(buildNumber({ filters }))[2]).toEqual({
      tab: 'filters',
      labelKey: 'boards.tab.filters-count',
      filterCount: 1,
    });
    expect(listTabs(buildText()).map(([tab]) => tab)).toEqual(['kind', 'data']);
  });

  it('falls back on the data when the component has not the tab', () => {
    expect(selectShownTab('slider', buildText())).toBe('data');
    expect(selectShownTab('slider', buildNumber())).toBe('slider');
  });
});
