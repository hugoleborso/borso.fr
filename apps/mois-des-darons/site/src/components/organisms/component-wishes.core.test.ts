import { isBoardComponentAllowed } from '@domain/board-rules.core';
import type { BoardComponent } from '@domain/board.types';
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
  applySettings,
  type ComponentKind,
  composeFirstWishes,
  readSlice,
  readWishes,
  type SettingsPatch,
  settleComponent,
} from './component-wishes.core';

const SLICE = {
  filters: [{ dimension: 'task', values: ['garage'] }],
  slider: { dimension: 'day', mode: 'until' },
} as const;
const EVERY_COMPONENT: readonly BoardComponent[] = [
  buildText({ isPoster: false }),
  buildNumber({ ...SLICE, measure: 'members' }),
  buildLight({ ...SLICE, comparison: '=', threshold: 12.5 }),
  buildShares({ ...SLICE, by: 'proof', measure: 'successes', cells: 4 }),
  buildBars({ ...SLICE, x: 'day', color: 'member', isCumulative: true }),
  buildBars({ ...SLICE, x: 'task', color: 'limit' }),
  buildLine({ ...SLICE, x: 'hour', color: null, isCumulative: false }),
  buildBubbles({ ...SLICE, by: 'task', x: 'points', y: 'members', size: 'active-days' }),
  buildCrossing({ ...SLICE, x: 'proposer', y: 'limit', measure: 'members' }),
  buildCrossing({ ...SLICE, kind: 'bars-3d', x: 'day', y: 'hour' }),
];
const EVERY_KIND: readonly ComponentKind[] = [
  'text',
  'number',
  'light',
  'shares',
  'bars',
  'line',
  'bubbles',
  'heat',
  'bars-3d',
];

function turnInto(component: BoardComponent, kind: ComponentKind): BoardComponent {
  return settleComponent(component.id, { ...readWishes(component), kind });
}

function change(component: BoardComponent, patch: SettingsPatch): BoardComponent {
  return settleComponent(component.id, applySettings(readWishes(component), component, patch));
}

// @FollowsBlueprint test-pure-unit
describe('the wishes read from a component', () => {
  it.each(EVERY_COMPONENT)('settle back into the same $kind', (component) => {
    expect(settleComponent(component.id, readWishes(component))).toEqual(component);
  });

  it.each(EVERY_COMPONENT)('settle into a component of any kind, from a $kind', (component) => {
    const turned = EVERY_KIND.map((kind) => turnInto(component, kind));
    expect(turned.map(({ kind }) => kind)).toEqual(EVERY_KIND);
    expect(turned.filter((one) => !isBoardComponentAllowed(one))).toEqual([]);
  });
});

describe('a new component', () => {
  it('starts ready to draw, whatever its kind', () => {
    const added = EVERY_KIND.map((kind) => settleComponent('new', composeFirstWishes(kind)));
    expect(added.filter((one) => !isBoardComponentAllowed(one))).toEqual([]);
    const frame = { id: 'new', title: '' };
    const slice = { filters: [], slider: null };
    expect(added).toEqual([
      { ...frame, cells: 1, kind: 'text', text: '', isPoster: true },
      { ...frame, ...slice, cells: 1, kind: 'number', measure: 'points' },
      {
        ...frame,
        ...slice,
        cells: 1,
        kind: 'light',
        measure: 'points',
        comparison: '>=',
        threshold: 100,
        onText: '',
        offText: '',
      },
      { ...frame, ...slice, cells: 1, kind: 'shares', by: 'member', measure: 'points' },
      {
        ...frame,
        ...slice,
        cells: 2,
        kind: 'bars',
        x: 'member',
        y: 'points',
        color: null,
        isCumulative: false,
      },
      {
        ...frame,
        ...slice,
        cells: 2,
        kind: 'line',
        x: 'day',
        y: 'points',
        color: 'member',
        isCumulative: true,
      },
      {
        ...frame,
        ...slice,
        cells: 2,
        kind: 'bubbles',
        by: 'member',
        x: 'active-days',
        y: 'points',
        size: 'successes',
      },
      { ...frame, ...slice, cells: 2, kind: 'heat', x: 'weekday', y: 'member', measure: 'points' },
      {
        ...frame,
        ...slice,
        cells: 2,
        kind: 'bars-3d',
        x: 'weekday',
        y: 'member',
        measure: 'points',
      },
    ]);
  });
});

describe('a change of kind', () => {
  it('puts time in X of a line, and what was in X in colour', () => {
    expect(turnInto(buildBars({ x: 'limit' }), 'line')).toMatchObject({ x: 'day', color: 'limit' });
    expect(turnInto(buildBars({ x: 'member', color: 'hour' }), 'line')).toMatchObject({
      x: 'hour',
      color: 'member',
    });
    expect(turnInto(buildBars({ x: 'member', color: 'limit' }), 'line')).toMatchObject({
      x: 'day',
      color: 'limit',
    });
    expect(turnInto(buildBars({ x: 'weekday', color: 'limit' }), 'line')).toMatchObject({
      x: 'weekday',
      color: 'limit',
    });
  });

  it('crosses two different dimensions', () => {
    expect(turnInto(buildBars({ x: 'member' }), 'heat')).toMatchObject({
      x: 'weekday',
      y: 'member',
    });
    expect(turnInto(buildBars({ x: 'weekday' }), 'heat')).toMatchObject({
      x: 'weekday',
      y: 'member',
    });
    expect(turnInto(buildBars({ x: 'day', color: 'limit' }), 'bars-3d')).toMatchObject({
      x: 'day',
      y: 'limit',
    });
    const alike = { ...composeFirstWishes('heat'), by: 'hour', second: 'hour' } as const;
    expect(settleComponent('one', alike)).toMatchObject({ x: 'weekday', y: 'hour' });
  });

  it('gives up a measure, a colour or a cumulative the new kind cannot show', () => {
    expect(turnInto(buildNumber({ measure: 'members' }), 'shares')).toMatchObject({
      measure: 'points',
    });
    expect(
      change(buildBars({ x: 'limit', color: 'member' }), { measure: 'members' }),
    ).toMatchObject({ y: 'members', color: null });
    expect(turnInto(buildCrossing({ x: 'member', y: 'hour' }), 'bars')).toMatchObject({
      x: 'member',
      color: null,
    });
    expect(change(buildBars({ x: 'day', isCumulative: true }), { by: 'member' })).toMatchObject({
      x: 'member',
      isCumulative: false,
    });
  });

  it('widens a small component that cannot stay small, and keeps a size that fits', () => {
    expect(turnInto(buildNumber({ cells: 1 }), 'bars').cells).toBe(2);
    expect(turnInto(buildNumber({ cells: 4 }), 'bars').cells).toBe(4);
  });

  it('gives back the chart as it was when the first kind returns', () => {
    const bars = buildBars({ cells: 2, x: 'day', color: 'member', y: 'points' });
    const wishes = { ...readWishes(bars), kind: 'text' } as const;
    expect(settleComponent(bars.id, { ...wishes, kind: 'bars' })).toEqual(bars);
  });
});

describe('a change of setting', () => {
  it('counts from what is on screen', () => {
    const number = buildNumber({ measure: 'members' });
    const shares = settleComponent(number.id, { ...readWishes(number), kind: 'shares' });
    const wishes = applySettings({ ...readWishes(number), kind: 'shares' }, shares, { by: 'task' });
    expect(wishes).toMatchObject({ kind: 'shares', by: 'task', measure: 'points' });
  });

  it('keeps the filters and the slider wished before a text', () => {
    const wishes = { ...readWishes(buildNumber(SLICE)), kind: 'text' } as const;
    const text = settleComponent('one', wishes);
    expect(applySettings(wishes, text, { text: 'Bravo' })).toMatchObject({
      ...SLICE,
      text: 'Bravo',
    });
  });

  it('swaps the two axes when one takes the dimension of the other', () => {
    const heat = buildCrossing({ x: 'hour', y: 'member' });
    expect(change(heat, { by: 'member' })).toMatchObject({ x: 'member', y: 'hour' });
    expect(change(heat, { second: 'hour' })).toMatchObject({ x: 'member', y: 'hour' });
    expect(change(heat, { by: 'task' })).toMatchObject({ x: 'task', y: 'member' });
    expect(change(heat, { second: 'task' })).toMatchObject({ x: 'hour', y: 'task' });
    expect(change(heat, { measure: 'points' })).toMatchObject({ x: 'hour', y: 'member' });
  });

  it('moves the colour of bars to X only when there is one', () => {
    const colored = buildBars({ x: 'weekday', color: 'member' });
    expect(change(colored, { by: 'member' })).toMatchObject({ x: 'member', color: 'weekday' });
    expect(change(buildBars({ x: 'weekday' }), { by: 'member' })).toMatchObject({
      x: 'member',
      color: null,
    });
    expect(
      applySettings(readWishes(buildBars({ x: 'member' })), buildBars({ x: 'member' }), {
        second: 'member',
      }),
    ).toMatchObject({ by: 'member', second: 'member' });
    expect(
      applySettings(readWishes(buildShares({ by: 'task' })), buildShares({ by: 'task' }), {
        by: 'task',
      }),
    ).toMatchObject({ by: 'task', second: null });
  });

  it('adds no second dimension to a chart of one, and no hole in its settings', () => {
    const shares = buildShares({ by: 'task' });
    expect(applySettings(readWishes(shares), shares, { measure: 'successes' }).second).toBeNull();
    expect(turnInto(buildNumber(), 'light')).toMatchObject({ comparison: '>=', threshold: 100 });
  });

  it('leaves the cumulative unsaid on bars that cannot accumulate', () => {
    expect(readWishes(buildBars({ x: 'member' })).isCumulative).toBeNull();
    expect(readWishes(buildBars({ x: 'day' })).isCumulative).toBe(false);
  });
});

describe('readSlice', () => {
  it('finds no filter and no slider on a text', () => {
    expect(readSlice(buildText())).toEqual({ filters: [], slider: null });
    expect(readSlice(buildNumber(SLICE))).toEqual(SLICE);
  });
});
