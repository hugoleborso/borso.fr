import { SHORT_PHONE_HEIGHT_PX } from './design-system.types.ts';
import type { ScrollMeasure } from './scroll-measure.core.ts';

const ROUNDING_PX = 1;

function isOverflowing({ contentPx, viewPx }: ScrollMeasure): boolean {
  return contentPx > viewPx + ROUNDING_PX;
}

function isExplainedBy(rowsPx: number, { contentPx, viewPx }: ScrollMeasure): boolean {
  return contentPx - rowsPx <= viewPx;
}

function describeOverflow(
  { element, axis, contentPx, viewPx }: ScrollMeasure,
  what: string,
): string {
  return `${element} ${what} ${axis}: ${String(contentPx)} px in ${String(viewPx)} px`;
}

function judgePage(measure: ScrollMeasure, isMarkRequired: boolean): string | null {
  if (!measure.isScrollable || !isOverflowing(measure)) return null;
  const rowsPx = isMarkRequired ? measure.markedPx : measure.listedPx;
  if (isExplainedBy(rowsPx, measure)) return null;
  const list = isMarkRequired ? 'one marked list' : 'one list';
  return `${describeOverflow(measure, 'scrolls')}, ${String(Math.round(rowsPx))} px of it ${list}`;
}

function judgeList(measure: ScrollMeasure): string | null {
  if (measure.axis === 'down' && measure.listCount !== 1)
    return `${measure.element} is marked list and holds ${String(measure.listCount)} lists`;
  if (measure.axis === 'down' && measure.strangerCount > 0)
    return `${measure.element} is marked list and holds ${String(measure.strangerCount)} elements outside its list`;
  if (measure.isMovedByPage || !isOverflowing(measure)) return null;
  if (isExplainedBy(measure.listedPx, measure)) return null;
  return `${describeOverflow(measure, 'scrolls')}, ${String(Math.round(measure.listedPx))} px of it one list`;
}

function judgeShortPhone(measure: ScrollMeasure): string | null {
  if (measure.screenHeightPx < SHORT_PHONE_HEIGHT_PX || !isOverflowing(measure)) return null;
  return describeOverflow(measure, 'is marked short-phone and does not fit');
}

function judgeMarked(measure: ScrollMeasure): string | null {
  switch (measure.mark) {
    case 'list':
      return judgeList(measure);
    case 'text':
      return null;
    case 'field':
      return measure.isTextField ? null : `${measure.element} is marked field and is no text field`;
    case 'short-phone':
      return judgeShortPhone(measure);
    default:
      return `${measure.element} carries an unknown mark, data-scrolls="${String(measure.mark)}"`;
  }
}

function judgeUnmarked(measure: ScrollMeasure, isMarkRequired: boolean): string | null {
  if (!measure.isScrollable || !isOverflowing(measure)) return null;
  if (isMarkRequired) return `${describeOverflow(measure, 'scrolls')}, without data-scrolls`;
  if (measure.isTextField || measure.isTextViewer) return null;
  if (isExplainedBy(measure.listedPx, measure)) return null;
  return `${describeOverflow(measure, 'scrolls')}, ${String(Math.round(measure.listedPx))} px of it one list`;
}

function judgeMeasure(measure: ScrollMeasure, isMarkRequired: boolean): string | null {
  if (measure.isPage) return judgePage(measure, isMarkRequired);
  return measure.mark === null ? judgeUnmarked(measure, isMarkRequired) : judgeMarked(measure);
}

// @FollowsBlueprint utils-pure-module
export function listScrollFaults(
  measures: readonly ScrollMeasure[],
  isMarkRequired: boolean,
): readonly string[] {
  return [
    ...new Set(
      measures
        .map((measure) => judgeMeasure(measure, isMarkRequired))
        .filter((fault): fault is string => fault !== null),
    ),
  ];
}
