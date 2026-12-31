/** @Feature shell */

import { debounce } from './debounce.utils';
import { reportScreenPlacementBreach } from '../observability/error-reporting.adapter';
import {
  type BoxOrigin,
  type FieldPlace,
  type FirstSeen,
  type FocusedField,
  innerScrollOf,
  isFieldInSight,
  isFieldLeftByMember,
  LASTING_BREACH_MS,
  listScreenPlacementBreaches,
  placedBarSpanOf,
  placeSeenOf,
  readFieldPlace,
  readUnzoomedLayout,
  type ScreenPlacementBreach,
  type ScreenPlacementMeasurement,
  type ScreenSpans,
  type UnzoomedLayout,
  SETTLE_DELAY_MS,
  sortBreachesByAge,
  type VerticalSpan,
  type VisibleArea,
  visibleSpanOf,
} from './screen-placement.core';

const TAB_BAR_SELECTOR = '[data-bottom-bar]';
const MEMBER_MOVES = ['touchmove', 'wheel'] as const;

interface MeasuredViewport extends EventTarget, VisibleArea {
  readonly pageTop: number;
  readonly width: number;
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

interface MeasuredScreen extends ScreenSpans {
  readonly origin: BoxOrigin & VisibleArea;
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
  const reportOnce = (
    breach: ScreenPlacementBreach,
    element: VerticalSpan,
    { height, zoom }: UnzoomedLayout,
  ): void => {
    if (reported.has(breach)) return;
    reported.add(breach);
    const measuredArea = { top: area.offsetTop, bottom: area.offsetTop + area.height };
    report(breach, { element, visible: measuredArea, layoutHeight: height, zoom });
  };
  let sighting: FocusedField | null = null;
  let firstSeen: FirstSeen = new Map();
  const readScreen = (): MeasuredScreen => {
    const page = host.document.documentElement;
    const { clientWidth, clientHeight } = page;
    const figures = { innerHeight: host.innerHeight, clientWidth, clientHeight };
    const layout = readUnzoomedLayout(figures, area);
    const { offsetTop, height, pageTop } = area;
    const origin = { offsetTop, height, pageTop, documentTop: spanOf(page).top };
    return { visible: visibleSpanOf(area, layout.height), layout, origin };
  };
  const focusedIn = (field: HTMLElement, screen: MeasuredScreen): FocusedField => ({
    field,
    place: readFieldPlace(spanOf(field), innerScrollOf(field), screen),
  });
  const readFieldPlaceNow = (screen: MeasuredScreen): FieldPlace | null => {
    const field = host.document.activeElement;
    if (!isTypedField(field)) return null;
    return focusedIn(field, screen).place;
  };
  const readFieldToJudge = (screen: MeasuredScreen): VerticalSpan | null => {
    const now = readFieldPlaceNow(screen);
    const before = placeSeenOf(host.document.activeElement, sighting);
    const shownHeight = area.height * screen.layout.zoom;
    if (isFieldLeftByMember({ before, now }, { visible: screen.visible, shownHeight })) return null;
    sighting = null;
    return now === null ? null : now.onLayout;
  };
  const checkPlacement = (): void => {
    const screen = readScreen();
    const tabBar = host.document.querySelector(TAB_BAR_SELECTOR);
    const placed = {
      tabBar:
        tabBar === null ? null : placedBarSpanOf(spanOf(tabBar), screen.origin, screen.layout),
      focusedField: readFieldToJudge(screen),
    };
    const found = listScreenPlacementBreaches(placed, screen);
    const sorted = sortBreachesByAge(found, firstSeen, Date.now());
    firstSeen = sorted.firstSeen;
    for (const { breach, element } of sorted.lasting) reportOnce(breach, element, screen.layout);
    if (sorted.isOneRecent) lookAgain();
  };
  const lookAgain = debounce(checkPlacement, LASTING_BREACH_MS);
  const checkOnceSettled = debounce(checkPlacement, SETTLE_DELAY_MS);
  const noteFieldBeforeMove = (): void => {
    const field = host.document.activeElement;
    if (!isTypedField(field)) return;
    checkOnceSettled();
    if (field === sighting?.field) return;
    const screen = readScreen();
    const focused = focusedIn(field, screen);
    sighting = isFieldInSight(focused.place, screen.visible) ? focused : null;
  };
  const waitForPageToStop = (): void => {
    if (sighting !== null) checkOnceSettled();
  };
  area.addEventListener('resize', checkOnceSettled);
  area.addEventListener('scroll', checkOnceSettled);
  host.document.addEventListener('focusin', checkOnceSettled);
  for (const move of MEMBER_MOVES) {
    host.document.addEventListener(move, noteFieldBeforeMove, true);
  }
  host.document.addEventListener('scroll', waitForPageToStop, true);
}
