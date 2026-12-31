/** @Feature shell */

import { debounce } from './debounce.utils';
import { reportScreenPlacementBreach } from '../observability/error-reporting.adapter';
import {
  layoutSpanOf,
  listScreenPlacementBreaches,
  type ScreenPlacementBreach,
  type ScreenPlacementMeasurement,
  SETTLE_DELAY_MS,
  type VerticalSpan,
  type VisibleArea,
  visibleSpanOf,
} from './screen-placement.core';

const TAB_BAR_SELECTOR = '[data-bottom-bar]';
const UNZOOMED_SCALE = 1;

interface MeasuredViewport extends EventTarget, VisibleArea {
  readonly pageTop: number;
  readonly scale: number;
}

export interface PlacementHost {
  readonly innerHeight: number;
  readonly visualViewport: MeasuredViewport | null;
  readonly document: Pick<
    Document,
    'activeElement' | 'addEventListener' | 'documentElement' | 'querySelector'
  >;
}

export type BreachReporter = (
  breach: ScreenPlacementBreach,
  measurement: ScreenPlacementMeasurement,
) => void;

function spanOf(element: Element): VerticalSpan {
  const box = element.getBoundingClientRect();
  return { top: box.top, bottom: box.bottom };
}

function isTypedField(element: Element | null): element is HTMLElement {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
}

/** @DependsOnExternal browser-scroll */
// @FollowsBlueprint injected-browser-api
export function watchScreenPlacement(
  host: PlacementHost = window,
  report: BreachReporter = reportScreenPlacementBreach,
): void {
  // eslint-disable-next-line borso/no-visual-viewport-in-layout -- reports a misplaced element to Sentry and places none
  const area = host.visualViewport;
  if (area === null) return;
  const reported = new Set<ScreenPlacementBreach>();
  const reportOnce = (breach: ScreenPlacementBreach, element: VerticalSpan): void => {
    if (reported.has(breach)) return;
    reported.add(breach);
    const measuredArea = { top: area.offsetTop, bottom: area.offsetTop + area.height };
    report(breach, { element, visible: measuredArea, layoutHeight: host.innerHeight });
  };
  const checkPlacement = (): void => {
    if (area.scale !== UNZOOMED_SCALE) return;
    const layoutHeight = host.innerHeight;
    const screen = { visible: visibleSpanOf(area, layoutHeight), layoutHeight };
    const tabBar = host.document.querySelector(TAB_BAR_SELECTOR);
    const field = host.document.activeElement;
    const isFieldTyped = isTypedField(field);
    const origin = {
      offsetTop: area.offsetTop,
      pageTop: area.pageTop,
      documentTop: spanOf(host.document.documentElement).top,
    };
    const placed = {
      tabBar: tabBar === null ? null : spanOf(tabBar),
      focusedField: isFieldTyped ? layoutSpanOf(spanOf(field), origin) : null,
    };
    for (const { breach, element } of listScreenPlacementBreaches(placed, screen)) {
      reportOnce(breach, element);
    }
  };
  const checkOnceSettled = debounce(checkPlacement, SETTLE_DELAY_MS);
  area.addEventListener('resize', checkOnceSettled);
  area.addEventListener('scroll', checkOnceSettled);
  host.document.addEventListener('focusin', checkOnceSettled);
}
