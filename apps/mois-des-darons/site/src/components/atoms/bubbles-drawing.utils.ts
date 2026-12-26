import type { ElementSize } from '../../lib/element-size.core';
import type { ChartWriting, PlacedText } from './chart-drawing.types';
import { type PlacedBubble, placeEveryName, type Segment } from './bubble-names.utils';
import { centerBaseline, cutText, measureText, measureWidest } from './chart-labels.utils';
import { selectRoundScale } from './chart-scale.utils';

const DOUBLE = 2;
const HALF = 0.5;
const LINE_GAP = 5;
const TEXT_GAP = 6;
const TICK_AIR = 16;
const LARGEST_SHARE = 0.08;
const LARGEST_RADIUS = { least: 7, most: 26 };
const SMALLEST_RADIUS = 4;
const LOW_PLOT = { height: 150, fromAspect: 1.8 };
const NUMBERS_FROM = 64;
const SIDE = { most: 0.4, gap: 10, lineGap: 2 };
const CAPITAL_SHARE = 0.75;
const NAME_LIFT = 3;

export interface ChartBubble {
  readonly key: string;
  readonly names: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface BubbleAxis {
  readonly title: string;
  readonly top: number;
  readonly writeValue: (value: number) => string;
}

export interface BubblesPlot extends Omit<ChartWriting, 'writeValue'> {
  readonly size: ElementSize;
  readonly bubbles: readonly ChartBubble[];
  readonly across: BubbleAxis;
  readonly upward: BubbleAxis;
  readonly sizeTitle: string;
  readonly topSize: number;
}

interface BubblesLayout {
  readonly grid: readonly (Segment & { readonly isZero: boolean })[];
  readonly bubbles: readonly PlacedBubble[];
  readonly leaders: readonly Segment[];
  readonly texts: readonly PlacedText[];
}

interface PlacedAxis {
  readonly ticks: readonly number[];
  readonly place: (value: number) => number;
}

function placeAxis(top: number, start: number, end: number, tickGap?: number): PlacedAxis {
  const scale = selectRoundScale(top, Math.abs(end - start), tickGap);
  return { ticks: scale.ticks, place: (value) => start + (value / scale.top) * (end - start) };
}

interface PlotRoom {
  readonly right: number;
  readonly ceiling: number;
  readonly floor: number;
  readonly hasNumbers: boolean;
  readonly writeFrame: (hiddenCount: number) => readonly PlacedText[];
}

function writeBesidePlot(plot: BubblesPlot): PlotRoom {
  const { size, labelSize, across, upward, sizeTitle, bubbles, writeRest } = plot;
  const titles = [`↑ ${upward.title}`, `→ ${across.title}`, sizeTitle];
  const width = Math.min(
    size.width * SIDE.most,
    measureWidest([...titles, writeRest(bubbles.length)], labelSize),
  );
  const left = size.width - width;
  const line = labelSize + SIDE.lineGap;
  const lineCount = Math.floor((size.height + SIDE.lineGap) / line);
  const hasNumbers = size.height >= NUMBERS_FROM;
  return {
    right: lineCount === 0 ? size.width : left - SIDE.gap,
    ceiling: 0,
    floor: size.height - (hasNumbers ? labelSize + LINE_GAP : 0),
    hasNumbers,
    writeFrame: (hiddenCount) =>
      [
        { key: 'upward title', text: `↑ ${upward.title}` },
        { key: 'across title', text: `→ ${across.title}` },
        { key: 'size title', text: sizeTitle },
        ...(hiddenCount === 0 ? [] : [{ key: 'rest', text: writeRest(hiddenCount) }]),
      ]
        .slice(0, lineCount)
        .map(({ key, text }, index) => ({
          key,
          text: cutText(text, width, labelSize),
          x: left,
          y: labelSize * CAPITAL_SHARE + index * line,
          anchor: 'start',
          tone: 'name',
        })),
  };
}

function writeAroundPlot(plot: BubblesPlot): PlotRoom {
  const { size, labelSize, across, upward, sizeTitle, writeRest } = plot;
  const line = labelSize + LINE_GAP;
  return {
    right: size.width,
    ceiling: line,
    floor: size.height - line * DOUBLE,
    hasNumbers: true,
    writeFrame: (hiddenCount) => {
      const rest = hiddenCount === 0 ? [] : [writeRest(hiddenCount)];
      const titleRoom = size.width - measureWidest(rest, labelSize) - TEXT_GAP;
      return [
        {
          key: 'upward title',
          text: cutText(`${upward.title}, ${sizeTitle}`, titleRoom, labelSize),
          x: 0,
          y: labelSize * CAPITAL_SHARE,
          anchor: 'start',
          tone: 'name',
        },
        {
          key: 'across title',
          text: across.title,
          x: size.width,
          y: size.height - LINE_GAP,
          anchor: 'end',
          tone: 'name',
        },
        ...rest.map((text): PlacedText => ({
          key: 'rest',
          text,
          x: size.width,
          y: labelSize * CAPITAL_SHARE,
          anchor: 'end',
          tone: 'name',
        })),
      ];
    },
  };
}

// @FollowsBlueprint utils-geometry
export function layoutBubbles(plot: BubblesPlot): BubblesLayout {
  const { size, labelSize, across, upward, topSize } = plot;
  const isLow = size.height < LOW_PLOT.height && size.width > size.height * LOW_PLOT.fromAspect;
  const { right, ceiling, floor, hasNumbers, writeFrame } = isLow
    ? writeBesidePlot(plot)
    : writeAroundPlot(plot);
  const largest = Math.min(
    LARGEST_RADIUS.most,
    (floor - ceiling) * HALF,
    Math.max(LARGEST_RADIUS.least, Math.min(size.width, size.height) * LARGEST_SHARE),
  );
  const smallest = Math.min(SMALLEST_RADIUS, largest);
  const rows = placeAxis(upward.top, floor - largest, ceiling + largest);
  const numbersWidth = measureWidest(rows.ticks.map(upward.writeValue), labelSize) + TEXT_GAP;
  const left = hasNumbers ? numbersWidth : 0;
  const columns = placeAxis(
    across.top,
    left + largest,
    right - largest,
    measureText(across.writeValue(across.top), labelSize) + TICK_AIR,
  );
  const ticks = hasNumbers
    ? { upward: rows.ticks, across: columns.ticks }
    : { upward: [], across: [] };
  const bubbles = plot.bubbles
    .map(({ key, names, ...bubble }) => ({
      key,
      names,
      x: columns.place(bubble.x),
      y: rows.place(bubble.y),
      radius: Math.max(smallest, largest * Math.sqrt(bubble.size / Math.max(1, topSize))),
    }))
    .toSorted((one, other) => other.radius - one.radius);
  const names = placeEveryName(
    bubbles,
    { left: columns.place(0), right, top: ceiling, bottom: rows.place(0) - NAME_LIFT },
    labelSize,
  );
  const numbers: readonly PlacedText[] = [
    ...ticks.upward.map((tick): PlacedText => ({
      key: `upward ${tick}`,
      text: upward.writeValue(tick),
      x: left - TEXT_GAP,
      y: centerBaseline(rows.place(tick), labelSize),
      anchor: 'end',
      tone: 'name',
    })),
    ...ticks.across.map((tick): PlacedText => ({
      key: `across ${tick}`,
      text: across.writeValue(tick),
      x: columns.place(tick),
      y: floor + labelSize,
      anchor: 'middle',
      tone: 'name',
    })),
  ];
  return {
    grid: [
      ...[0, ...ticks.upward].map((tick) => ({
        key: `upward ${tick}`,
        isZero: tick === 0,
        x1: left,
        x2: right,
        y1: rows.place(tick),
        y2: rows.place(tick),
      })),
      ...[0, ...ticks.across].map((tick) => ({
        key: `across ${tick}`,
        isZero: tick === 0,
        x1: columns.place(tick),
        x2: columns.place(tick),
        y1: ceiling,
        y2: floor,
      })),
    ],
    bubbles,
    leaders: names.flatMap(({ leader }) => leader ?? []),
    texts: [
      ...writeFrame(bubbles.length - names.length),
      ...numbers,
      ...names.map(({ text }) => text),
    ],
  };
}
