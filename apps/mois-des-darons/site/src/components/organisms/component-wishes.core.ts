import { canTakeCells, isColorAllowed } from '@domain/board-rules.core';
import {
  ADDITIVE_MEASURES,
  type BoardComponent,
  type BoardSlice,
  type ComponentCells,
  type Dimension,
  type Measure,
  TIME_DIMENSIONS,
} from '@domain/board.types';
import type { LightComponent } from '../../lib/board-data/board-reading.core';

const CELLS_OF_A_BAND: ComponentCells = 2;
const FIRST_THRESHOLD = 100;

export type ComponentKind = BoardComponent['kind'];

export interface ComponentWishes
  extends BoardSlice, Pick<LightComponent, 'comparison' | 'threshold' | 'onText' | 'offText'> {
  readonly kind: ComponentKind;
  readonly title: string;
  readonly cells: ComponentCells;
  readonly by: Dimension;
  readonly second: Dimension | null;
  readonly measure: Measure;
  readonly acrossMeasure: Measure;
  readonly sizeMeasure: Measure;
  readonly isCumulative: boolean | null;
  readonly text: string;
  readonly isPoster: boolean;
}

export type SettingsPatch = Partial<Omit<ComponentWishes, 'kind'>>;

const FIRST_WISHES: ComponentWishes = {
  kind: 'text',
  title: '',
  cells: 1,
  filters: [],
  slider: null,
  by: 'member',
  second: null,
  measure: 'points',
  acrossMeasure: 'active-days',
  sizeMeasure: 'successes',
  isCumulative: null,
  text: '',
  isPoster: true,
  comparison: '>=',
  threshold: FIRST_THRESHOLD,
  onText: '',
  offText: '',
};

type TimeDimension = (typeof TIME_DIMENSIONS)[number];

function findTimeDimension(dimension: Dimension | null): TimeDimension | undefined {
  return TIME_DIMENSIONS.find((time) => time === dimension);
}

function findAdditiveMeasure(measure: Measure): (typeof ADDITIVE_MEASURES)[number] | undefined {
  return ADDITIVE_MEASURES.find((additive) => additive === measure);
}

function orientOnTime({ by, second }: ComponentWishes): {
  readonly x: TimeDimension;
  readonly color: Dimension | null;
} {
  const time = findTimeDimension(by);
  if (time !== undefined) return { x: time, color: second };
  const secondTime = findTimeDimension(second);
  if (secondTime !== undefined) return { x: secondTime, color: by };
  return { x: 'day', color: second ?? by };
}

function orientCrossing({ by, second }: ComponentWishes): {
  readonly x: Dimension;
  readonly y: Dimension;
} {
  if (second !== null && second !== by) return { x: by, y: second };
  return { x: 'weekday', y: by === 'weekday' ? 'member' : by };
}

function keepColor(color: Dimension | null, axis: Dimension): Dimension | null {
  return isColorAllowed(color, axis) ? color : null;
}

type FrameSettings = Pick<BoardComponent, 'id' | 'title' | 'cells'>;
type Settlement = (frame: FrameSettings, wishes: ComponentWishes) => BoardComponent;

function selectSlice({ filters, slider }: ComponentWishes): BoardSlice {
  return { filters, slider };
}

const SETTLEMENT_BY_KIND: Readonly<Record<ComponentKind, Settlement>> = {
  text: (frame, { text, isPoster }) => ({ ...frame, kind: 'text', text, isPoster }),
  number: (frame, wishes) => ({
    ...frame,
    ...selectSlice(wishes),
    kind: 'number',
    measure: wishes.measure,
  }),
  light: (frame, wishes) => {
    const { measure, comparison, threshold, onText, offText } = wishes;
    const condition = { measure, comparison, threshold, onText, offText };
    return { ...frame, ...selectSlice(wishes), kind: 'light', ...condition };
  },
  shares: (frame, wishes) => ({
    ...frame,
    ...selectSlice(wishes),
    kind: 'shares',
    by: wishes.by,
    measure: findAdditiveMeasure(wishes.measure) ?? 'points',
  }),
  bars: (frame, wishes) => {
    const { by, second, measure, isCumulative } = wishes;
    return {
      ...frame,
      ...selectSlice(wishes),
      kind: 'bars',
      x: by,
      y: measure,
      color: findAdditiveMeasure(measure) === undefined ? null : keepColor(second, by),
      isCumulative: isCumulative === true && findTimeDimension(by) !== undefined,
    };
  },
  line: (frame, wishes) => {
    const { x, color } = orientOnTime(wishes);
    return {
      ...frame,
      ...selectSlice(wishes),
      kind: 'line',
      x,
      y: wishes.measure,
      color: keepColor(color, x),
      isCumulative: wishes.isCumulative ?? true,
    };
  },
  bubbles: (frame, wishes) => ({
    ...frame,
    ...selectSlice(wishes),
    kind: 'bubbles',
    by: wishes.by,
    x: wishes.acrossMeasure,
    y: wishes.measure,
    size: wishes.sizeMeasure,
  }),
  heat: (frame, wishes) => ({ ...settleCrossing(frame, wishes), kind: 'heat' }),
  'bars-3d': (frame, wishes) => ({ ...settleCrossing(frame, wishes), kind: 'bars-3d' }),
};

function settleCrossing(frame: FrameSettings, wishes: ComponentWishes) {
  return { ...frame, ...selectSlice(wishes), ...orientCrossing(wishes), measure: wishes.measure };
}

// @FollowsBlueprint core-decision
export function settleComponent(id: string, wishes: ComponentWishes): BoardComponent {
  const { kind, title } = wishes;
  const cells = canTakeCells(kind, wishes.cells) ? wishes.cells : CELLS_OF_A_BAND;
  return SETTLEMENT_BY_KIND[kind]({ id, title, cells }, wishes);
}

function readKindSettings(component: BoardComponent): SettingsPatch {
  switch (component.kind) {
    case 'text':
      return { text: component.text, isPoster: component.isPoster };
    case 'number':
      return { measure: component.measure };
    case 'light': {
      const { measure, comparison, threshold, onText, offText } = component;
      return { measure, comparison, threshold, onText, offText };
    }
    case 'shares':
      return { by: component.by, measure: component.measure };
    case 'bars':
    case 'line': {
      const { x, y, color, isCumulative } = component;
      const canAccumulate = findTimeDimension(x) !== undefined;
      return { by: x, measure: y, second: color, ...(canAccumulate ? { isCumulative } : {}) };
    }
    case 'bubbles': {
      const { by, x, y, size } = component;
      return { by, acrossMeasure: x, measure: y, sizeMeasure: size };
    }
    case 'heat':
    case 'bars-3d':
      return { by: component.x, second: component.y, measure: component.measure };
  }
}

export function readSlice(component: BoardComponent): BoardSlice {
  if (component.kind === 'text') return { filters: [], slider: null };
  return { filters: component.filters, slider: component.slider };
}

function readSettings(component: BoardComponent): SettingsPatch {
  const { title, cells } = component;
  const slice = component.kind === 'text' ? {} : readSlice(component);
  return { title, cells, ...slice, ...readKindSettings(component) };
}

function giveWay(shown: SettingsPatch, patch: SettingsPatch): SettingsPatch {
  if (patch.by !== undefined && patch.by === shown.second)
    return { ...patch, second: shown.by ?? null };
  if (shown.second && patch.second === shown.by) {
    return { ...patch, by: shown.second };
  }
  return patch;
}

export function composeFirstWishes(kind: ComponentKind): ComponentWishes {
  return { ...FIRST_WISHES, kind };
}

export function readWishes(component: BoardComponent): ComponentWishes {
  return { ...composeFirstWishes(component.kind), ...readSettings(component) };
}

export function applySettings(
  wishes: ComponentWishes,
  component: BoardComponent,
  patch: SettingsPatch,
): ComponentWishes {
  const shown = readSettings(component);
  return { ...wishes, ...shown, ...giveWay(shown, patch) };
}
