import type {
  BoardComponent,
  BoardFilter,
  BoardSlider,
  Dimension,
  Measure,
} from '@domain/board.types';
import { TASK_LIMITS } from '@domain/task-limit.core';
import type { TFunction } from 'i18next';
import {
  formatDayNumber,
  formatHourOfDay,
  formatMonthDay,
  formatShortWeekdayName,
  formatWeekdayName,
  formatWeekdayNameInitial,
} from '../day-label.utils';
import { selectLimitLabelKey } from '../task-limit-label.core';
import type { BoardData } from './board-facts.core';
import type { LightComponent, LightReading } from './board-reading.core';
import type { ChartAbsence, ValueGroup } from './board-series.core';

const FRENCH = 'fr';
const numberFormat = new Intl.NumberFormat(FRENCH, { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat(FRENCH, { style: 'percent', maximumFractionDigits: 1 });
const namesFormat = new Intl.ListFormat(FRENCH);
const PERCENT = 100;

const LABEL_KEY_BY_MEASURE = {
  points: 'boards.measure.points',
  successes: 'boards.measure.successes',
  'goal-share': 'boards.measure.goal-share',
  'points-per-success': 'boards.measure.points-per-success',
  members: 'boards.measure.members',
  tasks: 'boards.measure.tasks',
  'active-days': 'boards.measure.active-days',
} as const satisfies Readonly<Record<Measure, string>>;

const GROUPING_KEY_BY_DIMENSION = {
  day: 'boards.grouping.day',
  weekday: 'boards.grouping.weekday',
  hour: 'boards.grouping.hour',
  member: 'boards.grouping.member',
  task: 'boards.grouping.task',
  limit: 'boards.grouping.limit',
  proof: 'boards.grouping.proof',
  proposer: 'boards.grouping.proposer',
} as const satisfies Readonly<Record<Dimension, string>>;

export const SYMBOL_BY_COMPARISON = { '>=': '≥', '<=': '≤', '=': '=' } as const;

const LABEL_KEY_BY_ABSENCE = {
  'no-success': 'boards.no-success',
  'no-goal': 'boards.no-goal',
} as const satisfies Readonly<Record<ChartAbsence, string>>;

export interface LightWording {
  readonly label: string;
  readonly detail: string;
}

type ChartedComponent = Exclude<BoardComponent, { kind: 'text' }>;

function startInLowerCase(label: string): string {
  return `${label.charAt(0).toLocaleLowerCase(FRENCH)}${label.slice(1)}`;
}

function formatValue(measure: Measure, value: number): string {
  return measure === 'goal-share'
    ? percentFormat.format(value / PERCENT)
    : numberFormat.format(value);
}

function formatCondition({ measure, comparison, threshold }: LightComponent): string {
  return `${SYMBOL_BY_COMPARISON[comparison]}\u{A0}${formatValue(measure, threshold)}`;
}

function listMeasures(component: ChartedComponent): readonly Measure[] {
  if (component.kind === 'bubbles') return [component.x, component.y];
  if (component.kind === 'bars' || component.kind === 'line') return [component.y];
  return [component.measure];
}

function listGroupings(component: ChartedComponent): readonly Dimension[] {
  if (component.kind === 'number' || component.kind === 'light') return [];
  if (component.kind === 'shares' || component.kind === 'bubbles') return [component.by];
  if (component.kind === 'bars' || component.kind === 'line') {
    return component.color === null ? [component.x] : [component.x, component.color];
  }
  return [component.x, component.y];
}

function startInUpperCase(label: string): string {
  return `${label.charAt(0).toLocaleUpperCase(FRENCH)}${label.slice(1)}`;
}

type ValueNaming = (value: string, data: BoardData, translate: TFunction) => string | undefined;

const nameMember: ValueNaming = (value, { members }) =>
  members.find(({ id }) => id === value)?.pseudo;

const NAMING_BY_DIMENSION: Readonly<Record<Dimension, ValueNaming>> = {
  day: formatMonthDay,
  weekday: formatWeekdayName,
  hour: formatHourOfDay,
  member: nameMember,
  task: (value, { tasks }) => tasks.find(({ id }) => id === value)?.title,
  limit: (value, _data, translate) => {
    const limit = TASK_LIMITS.find((known) => known === value);
    return limit && startInLowerCase(translate(selectLimitLabelKey(limit)));
  },
  proof: (value, _data, translate) =>
    startInLowerCase(translate(value === 'with' ? 'boards.proof.with' : 'boards.proof.without')),
  proposer: nameMember,
};

const SHORTENING_BY_DIMENSION: Readonly<
  Partial<Record<Dimension, readonly ((value: string) => string)[]>>
> = {
  day: [formatDayNumber],
  weekday: [formatShortWeekdayName, formatWeekdayNameInitial],
  hour: [(hour) => hour],
};

function describeFilter(
  { dimension, values }: BoardFilter,
  data: BoardData,
  translate: TFunction,
): readonly string[] {
  const names = values.flatMap(
    (value) => NAMING_BY_DIMENSION[dimension](value, data, translate) ?? [],
  );
  const [name, ...others] = names;
  if (name === undefined) return [];
  const kept =
    others.length === 0
      ? name
      : translate('boards.title.shortened', { name, count: others.length });
  return [dimension === 'proposer' ? translate('boards.title.proposed-by', { names: kept }) : kept];
}

function composeAutomaticTitle(
  component: ChartedComponent,
  data: BoardData,
  translate: TFunction,
): string {
  const labels = listMeasures(component).map((measure) => describeMeasure(measure, translate));
  const subject = namesFormat.format(
    labels.map((label, position) => (position === 0 ? label : startInLowerCase(label))),
  );
  const grouped = listGroupings(component).reduce(
    (title, dimension, position) =>
      translate(position === 0 ? 'boards.title.grouped' : 'boards.title.crossed', {
        subject: title,
        grouping: translate(GROUPING_KEY_BY_DIMENSION[dimension]),
      }),
    subject,
  );
  const isCumulative = 'isCumulative' in component && component.isCumulative;
  return [
    grouped,
    ...(isCumulative ? [translate('boards.title.cumulative')] : []),
    ...component.filters.flatMap((filter) => describeFilter(filter, data, translate)),
  ].join(', ');
}

// @FollowsBlueprint core-projection
export function composeComponentTitle(
  component: BoardComponent,
  data: BoardData,
  translate: TFunction,
): string {
  if (component.title !== '' || component.kind === 'text') return component.title;
  return composeAutomaticTitle(component, data, translate);
}

export function describeMeasure(measure: Measure, translate: TFunction): string {
  return translate(LABEL_KEY_BY_MEASURE[measure]);
}

export function describeDimension(dimension: Dimension, translate: TFunction): string {
  return startInUpperCase(translate(GROUPING_KEY_BY_DIMENSION[dimension]));
}

export function describeBubbleSize(measure: Measure, translate: TFunction): string {
  return translate('boards.bubble-size', {
    measure: startInLowerCase(describeMeasure(measure, translate)),
  });
}

export function describeFigure(
  measure: Measure,
  value: number | null,
  translate: TFunction,
): string {
  return value === null ? translate('boards.no-goal') : formatValue(measure, value);
}

export function describeLight(
  light: LightComponent,
  { value, isOn }: LightReading,
  translate: TFunction,
): LightWording {
  const figure = describeFigure(light.measure, value, translate);
  if (value === null) return { label: figure, detail: '' };
  return {
    label: isOn ? light.onText : light.offText,
    detail: `${figure} (${formatCondition(light)})`,
  };
}

export function listValueNames(
  dimension: Dimension,
  value: string,
  data: BoardData,
  translate: TFunction,
): readonly string[] {
  const name = NAMING_BY_DIMENSION[dimension](value, data, translate) ?? '';
  const shortenings = SHORTENING_BY_DIMENSION[dimension] ?? [];
  return [name, ...shortenings.map((shorten) => shorten(value))].map(startInUpperCase);
}

export function describeValue(
  dimension: Dimension,
  value: string,
  data: BoardData,
  translate: TFunction,
): string {
  return listValueNames(dimension, value, data, translate).slice(0, 1).join();
}

export function describePosition(
  { dimension, mode }: BoardSlider,
  value: string,
  data: BoardData,
  translate: TFunction,
): string {
  const name = describeValue(dimension, value, data, translate);
  if (mode === 'only') return name;
  return translate(dimension === 'hour' ? 'boards.until.hour' : 'boards.until.day', { name });
}

export function describeValueGroup(
  dimension: Dimension,
  { color, values }: ValueGroup,
  data: BoardData,
  translate: TFunction,
): string {
  if (color === 'other') return translate('boards.others');
  return values.map((value) => describeValue(dimension, value, data, translate)).join();
}

export function describeShare(value: number, total: number): string {
  return formatValue('goal-share', Math.round((value * PERCENT) / total));
}

export function describeAbsence(absence: ChartAbsence, translate: TFunction): string {
  return translate(LABEL_KEY_BY_ABSENCE[absence]);
}
