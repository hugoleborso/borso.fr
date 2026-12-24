import type { ElementSize } from '../../lib/element-size.core';
import type { ChartWriting, PlacedText } from './chart-drawing.types';
import { type PlacedBubble, placeEveryName, type Segment } from './bubble-names.utils';
import { centerBaseline, cutText, measureText, measureWidest } from './chart-labels.utils';
import { selectRoundScale } from './chart-scale.utils';

const HALF = 0.5;
const DOUBLE = 2;
const LINE_GAP = 5;
const TEXT_GAP = 6;
const TICK_AIR = 16;
const LARGEST_SHARE = 0.08;
const LARGEST_RADIUS = { least: 7, most: 26 };
const SMALLEST_RADIUS = 4;
const TITLE_LINE_FROM = 150;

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
  const { ticks } = selectRoundScale(top, Math.abs(end - start), tickGap);
  const highest = Math.max(top, ...ticks.slice(0, 1));
  return {
    ticks: ticks.filter((tick) => tick <= highest),
    place: (value) => start + (value / highest) * (end - start),
  };
}

// @FollowsBlueprint utils-geometry
export function layoutBubbles(plot: BubblesPlot): BubblesLayout {
  const { size, labelSize, across, upward, sizeTitle, topSize, writeRest } = plot;
  const line = labelSize + LINE_GAP;
  const hasTitleLine = size.height >= TITLE_LINE_FROM;
  const largest = Math.min(
    LARGEST_RADIUS.most,
    Math.max(LARGEST_RADIUS.least, Math.min(size.width, size.height) * LARGEST_SHARE),
  );
  const ceiling = line;
  const floor = size.height - line * (hasTitleLine ? DOUBLE : 1);
  const rows = placeAxis(upward.top, floor - largest, ceiling + largest);
  const left = measureWidest(rows.ticks.map(upward.writeValue), labelSize) + TEXT_GAP;
  const columns = placeAxis(
    across.top,
    left + largest,
    size.width - largest,
    measureText(across.writeValue(across.top), labelSize) + TICK_AIR,
  );
  const bubbles = plot.bubbles
    .map(({ key, names, ...bubble }) => ({
      key,
      names,
      x: columns.place(bubble.x),
      y: rows.place(bubble.y),
      radius: Math.max(SMALLEST_RADIUS, largest * Math.sqrt(bubble.size / Math.max(1, topSize))),
    }))
    .toSorted((one, other) => other.radius - one.radius);
  const bounds = { left, right: size.width, top: ceiling, bottom: floor };
  const names = placeEveryName(bubbles, bounds, labelSize);
  const hidden = bubbles.length - names.length;
  const rest = hidden === 0 ? [] : [writeRest(hidden)];
  const upwardTitleRoom = size.width - measureWidest(rest, labelSize) - TEXT_GAP;
  const acrossTitleLeft = size.width - measureText(across.title, labelSize);
  const tickTexts = columns.ticks.flatMap((tick): readonly PlacedText[] => {
    const text = across.writeValue(tick);
    const right = columns.place(tick) + measureText(text, labelSize) * HALF;
    const isHidden = !hasTitleLine && right + TEXT_GAP > acrossTitleLeft;
    return isHidden
      ? []
      : [
          {
            key: `across ${tick}`,
            text,
            x: columns.place(tick),
            y: floor + labelSize,
            anchor: 'middle',
            tone: 'name',
          },
        ];
  });
  const frame: readonly PlacedText[] = [
    {
      key: 'upward title',
      text: cutText(`${upward.title}, ${sizeTitle}`, upwardTitleRoom, labelSize),
      x: 0,
      y: labelSize * (1 - HALF * HALF),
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
    ...rows.ticks.map((tick): PlacedText => ({
      key: `upward ${tick}`,
      text: upward.writeValue(tick),
      x: left - TEXT_GAP,
      y: centerBaseline(rows.place(tick), labelSize),
      anchor: 'end',
      tone: 'name',
    })),
  ];
  const restTexts = rest.map((text): PlacedText => ({
    key: 'rest',
    text,
    x: size.width,
    y: labelSize * (1 - HALF * HALF),
    anchor: 'end',
    tone: 'name',
  }));
  return {
    grid: [
      ...[0, ...rows.ticks].map((tick) => ({
        key: `upward ${tick}`,
        isZero: tick === 0,
        x1: left,
        x2: size.width,
        y1: rows.place(tick),
        y2: rows.place(tick),
      })),
      ...[0, ...columns.ticks].map((tick) => ({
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
    texts: [...frame, ...tickTexts, ...names.map(({ text }) => text), ...restTexts],
  };
}
