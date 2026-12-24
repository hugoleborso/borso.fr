import { type BoardComponent, type Dimension, TIME_DIMENSIONS } from '@domain/board.types';
import { composeBubblesFrame, readBubbles } from './board-bubbles.core';
import { composeCrossingFrame, readCrossing } from './board-crossing.core';
import { selectFactGroup } from './board-dimensions.core';
import type { BoardData } from './board-facts.core';
import { readMeasure } from './board-measures.core';
import { readFigure } from './board-reading.core';
import {
  compareLargestFirst,
  composeSeriesFrame,
  listAxisValues,
  listShareGroups,
  readSeries,
  readShares,
  selectChartAbsence,
  sortLargestFirst,
  type ValueGroup,
} from './board-series.core';
import {
  listSliderPositions,
  selectFactsAtPosition,
  selectReachedValues,
} from './board-slider.core';
import type { ValuesReader, ValuesRow, ValuesTable, ValuesWriting } from './board-values.types';

const NOT_REACHED = '';
const TIME = new Set<Dimension>(TIME_DIMENSIONS);

type ComponentOf<Kind> = Extract<BoardComponent, { kind: Kind }>;
type SeriesComponent = ComponentOf<'bars' | 'line'>;
type CrossingComponent = Extract<BoardComponent, { measure: unknown; x: unknown }>;
type FigureComponent = ComponentOf<'number' | 'light'>;

function composeReader(
  readList: (position: number, tappedKey: string | null) => ValuesTable,
  readDetails: (openedKey: string, position: number) => ValuesTable,
): ValuesReader {
  return (position, tappedKey) => {
    const list = readList(position, tappedKey);
    const tapped = list.rows.find(({ key }) => key === tappedKey);
    if (tapped?.tapEffect === 'open') {
      return { opened: tapped, pickedKey: null, table: readDetails(tapped.key, position) };
    }
    return { opened: null, pickedKey: tapped?.key ?? null, table: list };
  };
}

function composePlainRow(name: string, key: string, figures: readonly string[]): ValuesRow {
  return { key, color: null, name, figures, tapEffect: null };
}

function prepareFigures(
  component: FigureComponent,
  data: BoardData,
  writing: ValuesWriting,
): ValuesReader | null {
  const { slider, measure } = component;
  if (slider === null) return null;
  const { dimension } = slider;
  const table = {
    headings: [writing.nameDimension(dimension), writing.nameMeasure(measure)],
    rows: listSliderPositions(component, data).map((value, position) =>
      composePlainRow(writing.nameValue(dimension, value), value, [
        writing.writeFigure(measure, readFigure(component, data, position)),
      ]),
    ),
  };
  return () => ({ opened: null, pickedKey: null, table });
}

interface MeasuredRow {
  readonly row: ValuesRow;
  readonly value: number | null;
}

function orderRows(dimension: Dimension, measured: readonly MeasuredRow[]): readonly ValuesRow[] {
  const ordered = TIME.has(dimension)
    ? measured
    : measured.toSorted((left, right) => compareLargestFirst(left.value, right.value));
  return ordered.map(({ row }) => row);
}

function prepareShares(
  component: ComponentOf<'shares'>,
  data: BoardData,
  writing: ValuesWriting,
): ValuesReader | null {
  const { by, measure } = component;
  const groups = listShareGroups(component, data);
  if (selectChartAbsence(component, groups, data) !== null) return null;
  const headings = [writing.nameDimension(by), writing.nameMeasure(measure), writing.nameShare()];
  const readTotal = (position: number): number =>
    readShares(component, groups, data, position).reduce((total, { value }) => total + value, 0);
  const writeFigures = (value: number, total: number): readonly string[] => [
    writing.writeFigure(measure, value),
    writing.writeShare(value, Math.max(1, total)),
  ];
  return composeReader(
    (position, tappedKey) => {
      const total = readTotal(position);
      return {
        headings,
        rows: sortLargestFirst(readShares(component, groups, data, position), ({ value }) => value)
          .filter(({ group, value }) => value > 0 || group.color === tappedKey)
          .map(({ group, value }) => ({
            key: group.color,
            color: group.color,
            name: writing.nameGroup(by, group),
            figures: writeFigures(value, total),
            tapEffect: group.color === 'other' ? 'open' : 'pick',
          })),
      };
    },
    (openedKey, position) => {
      const total = readTotal(position);
      const parts = groups
        .filter(({ color }) => color === openedKey)
        .flatMap((group) => group.values.map((value) => ({ ...group, values: [value] })));
      return {
        headings,
        rows: orderRows(
          by,
          readShares(component, parts, data, position)
            .filter(({ value }) => value > 0)
            .map(({ group, value }) => {
              const key = group.values.join();
              const figures = writeFigures(value, total);
              return { value, row: composePlainRow(writing.nameValue(by, key), key, figures) };
            }),
        ),
      };
    },
  );
}

function prepareSeries(
  component: SeriesComponent,
  data: BoardData,
  writing: ValuesWriting,
): ValuesReader | null {
  const { kind, x, y, color } = component;
  const { categories, groups } = composeSeriesFrame(component, data);
  if (selectChartAbsence(component, groups, data) !== null) return null;
  const measureName = writing.nameMeasure(y);
  const readCategories = (readGroups: readonly ValueGroup[], position: number): ValuesTable => ({
    headings: [writing.nameDimension(x), measureName],
    rows: readSeries(component, { categories, groups: readGroups }, data, position).flatMap(
      ({ values }) =>
        orderRows(
          x,
          categories.map((category, index) => {
            const value = values[index] ?? null;
            const figure = value === null ? NOT_REACHED : writing.writeFigure(y, value);
            return {
              value,
              row: composePlainRow(writing.nameValue(x, category), category, [figure]),
            };
          }),
        ),
    ),
  });
  if (color === null)
    return (position) => ({
      opened: null,
      pickedKey: null,
      table: readCategories(groups, position),
    });
  return composeReader(
    (position, tappedKey) => {
      const series = readSeries(component, { categories, groups }, data, position);
      return {
        headings: [writing.nameDimension(color), measureName],
        rows: sortLargestFirst(series, ({ total }) => total)
          .filter(
            ({ group, drawnCount }) =>
              kind === 'line' || drawnCount > 0 || group.color === tappedKey,
          )
          .map(({ group, total }) => ({
            key: group.color,
            color: group.color,
            name: writing.nameGroup(color, group),
            figures: [writing.writeFigure(y, total)],
            tapEffect: 'open' as const,
          })),
      };
    },
    (openedKey, position) =>
      readCategories(
        groups.filter((group) => group.color === openedKey),
        position,
      ),
  );
}

function prepareBubbles(
  component: ComponentOf<'bubbles'>,
  data: BoardData,
  writing: ValuesWriting,
): ValuesReader | null {
  const { by, x, y, size } = component;
  const frame = composeBubblesFrame(component, data);
  if (selectChartAbsence(component, frame.values, data) !== null) return null;
  const values = listAxisValues({ ...component, dimension: by, measure: y }, data).filter((value) =>
    frame.values.includes(value),
  );
  const columns = (
    [
      { measure: y, axis: 'y' },
      { measure: x, axis: 'x' },
      { measure: size, axis: 'size' },
    ] as const
  ).filter(({ measure }, index, all) => all.findIndex((one) => one.measure === measure) === index);
  return (position) => {
    const bubbles = readBubbles(component, { values }, data, position);
    return {
      opened: null,
      pickedKey: null,
      table: {
        headings: [
          writing.nameDimension(by),
          ...columns.map(({ measure }) => writing.nameMeasure(measure)),
        ],
        rows: orderRows(
          by,
          values.map((value) => {
            const bubble = bubbles.find((one) => one.value === value);
            const figures = columns.map(({ measure, axis }) =>
              bubble === undefined ? NOT_REACHED : writing.writeFigure(measure, bubble[axis]),
            );
            const row = composePlainRow(writing.nameValue(by, value), value, figures);
            return { value: bubble?.y ?? null, row };
          }),
        ),
      },
    };
  };
}

function prepareCrossing(
  component: CrossingComponent,
  data: BoardData,
  writing: ValuesWriting,
): ValuesReader | null {
  const { x, y, measure, slider } = component;
  const { columns, rows } = composeCrossingFrame(component, data);
  if (selectChartAbsence(component, columns, data) !== null) return null;
  const measureName = writing.nameMeasure(measure);
  const writeValue = (value: number | null): string =>
    value === null ? NOT_REACHED : writing.writeFigure(measure, value);
  const readRows = (readFor: readonly string[], position: number) =>
    readCrossing(component, { columns, rows: readFor }, data, position);
  return composeReader(
    (position) => {
      const whole = selectFactsAtPosition(component, data, position);
      const reached =
        slider?.dimension === y ? selectReachedValues(component, data, position) : rows;
      return {
        headings: [writing.nameDimension(y), measureName],
        rows: orderRows(
          y,
          rows.map((row) => {
            const own = selectFactGroup(whole, [{ dimension: y, values: [row] }]);
            const value = reached.includes(row) ? readMeasure(measure, own) : null;
            const plain = composePlainRow(writing.nameValue(y, row), row, [writeValue(value)]);
            return { value, row: { ...plain, tapEffect: 'open' as const } };
          }),
        ),
      };
    },
    (openedKey, position) => ({
      headings: [writing.nameDimension(x), measureName],
      rows: readRows([openedKey], position).flatMap((values) =>
        orderRows(
          x,
          columns.map((column, index) => {
            const value = values[index] ?? null;
            const row = composePlainRow(writing.nameValue(x, column), column, [writeValue(value)]);
            return { value, row };
          }),
        ),
      ),
    }),
  );
}

// @FollowsBlueprint core-view-projection
export function prepareValues(
  component: BoardComponent,
  data: BoardData,
  writing: ValuesWriting,
): ValuesReader | null {
  switch (component.kind) {
    case 'text':
      return null;
    case 'number':
    case 'light':
      return prepareFigures(component, data, writing);
    case 'shares':
      return prepareShares(component, data, writing);
    case 'bars':
    case 'line':
      return prepareSeries(component, data, writing);
    case 'bubbles':
      return prepareBubbles(component, data, writing);
    case 'heat':
    case 'bars-3d':
      return prepareCrossing(component, data, writing);
  }
}
