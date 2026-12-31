/** @Feature shell */

export const PINNED_EDGE_TOLERANCE_PX = 2;
export const MINIMUM_VISIBLE_FIELD_PX = 16;
export const SETTLE_DELAY_MS = 400;
export const LASTING_BREACH_MS = 1000;

export interface VerticalSpan {
  readonly top: number;
  readonly bottom: number;
}

export interface VisibleArea {
  readonly offsetTop: number;
  readonly height: number;
}

export type ScreenPlacementBreach = 'tab-bar-off-layout-bottom' | 'focused-field-off-screen';

export interface ScreenPlacementMeasurement {
  readonly element: VerticalSpan;
  readonly visible: VerticalSpan;
  readonly layoutHeight: number;
  readonly zoom: number;
}

export interface PageFigures {
  readonly innerHeight: number;
  readonly clientWidth: number;
  readonly clientHeight: number;
}

export interface UnzoomedLayout {
  readonly height: number;
  readonly zoom: number;
}

export function readUnzoomedLayout(
  page: PageFigures,
  visible: { readonly width: number; readonly height: number; readonly offsetTop: number },
): UnzoomedLayout {
  if (visible.width > page.clientWidth) {
    return { height: page.innerHeight + Math.min(visible.offsetTop, 0), zoom: 1 };
  }
  const zoom = visible.width > 0 ? Math.max(page.clientWidth / visible.width, 1) : 1;
  const shownHeight = Math.max(page.innerHeight, visible.height) * zoom;
  return {
    height: Math.max(page.innerHeight, Math.min(page.clientHeight, shownHeight)),
    zoom,
  };
}

function pageSlideOf(area: VisibleArea, layoutHeight: number): number {
  return Math.min(Math.max(area.offsetTop, 0), Math.max(layoutHeight - area.height, 0));
}

// @FollowsBlueprint core-decision
export function visibleSpanOf(area: VisibleArea, layoutHeight: number): VerticalSpan | null {
  if (area.height <= 0) return null;
  const top = pageSlideOf(area, layoutHeight);
  return { top, bottom: top + area.height };
}

export interface BoxOrigin {
  readonly offsetTop: number;
  readonly pageTop: number;
  readonly documentTop: number;
}

export function layoutSpanOf(box: VerticalSpan, origin: BoxOrigin): VerticalSpan {
  const layoutTop = origin.documentTop + origin.pageTop - origin.offsetTop;
  return { top: box.top - layoutTop, bottom: box.bottom - layoutTop };
}

export function placedBarSpanOf(
  bar: VerticalSpan,
  area: BoxOrigin & VisibleArea,
  layout: UnzoomedLayout,
): VerticalSpan {
  const { top, bottom } = layoutSpanOf(bar, area);
  const slideTakenBack = layout.zoom > 1 ? 0 : pageSlideOf(area, layout.height);
  return { top: top - slideTakenBack, bottom: bottom - slideTakenBack };
}

function isRendered(span: VerticalSpan): boolean {
  return span.bottom > span.top;
}

export function isTabBarOffLayoutBottom(bar: VerticalSpan, layout: UnzoomedLayout): boolean {
  const tolerance = PINNED_EDGE_TOLERANCE_PX * layout.zoom;
  return isRendered(bar) && Math.abs(bar.bottom - layout.height) > tolerance;
}

export function isFieldOffScreen(field: VerticalSpan, visible: VerticalSpan): boolean {
  const shownHeight = Math.min(field.bottom, visible.bottom) - Math.max(field.top, visible.top);
  const expectedHeight = Math.min(MINIMUM_VISIBLE_FIELD_PX, field.bottom - field.top);
  return isRendered(field) && shownHeight < expectedHeight;
}

export interface ScrolledNode {
  readonly parentElement: ScrolledNode | null;
  readonly scrollTop: number;
}

export function innerScrollOf({ parentElement: parent }: ScrolledNode): number {
  if (!parent?.parentElement) return 0;
  return parent.scrollTop + innerScrollOf(parent);
}

export interface FieldPlace {
  readonly onLayout: VerticalSpan;
  readonly onScreen: VerticalSpan;
  readonly topInDocument: number;
  readonly topInLayout: number;
}

export interface FocusedField {
  readonly field: unknown;
  readonly place: FieldPlace;
}

export function placeSeenOf(field: unknown, sighting: FocusedField | null): FieldPlace | null {
  if (sighting === null || sighting.field !== field) return null;
  return sighting.place;
}

export function readFieldPlace(
  box: VerticalSpan,
  innerScroll: number,
  { origin, layout }: { readonly origin: BoxOrigin; readonly layout: UnzoomedLayout },
): FieldPlace {
  const onLayout = layoutSpanOf(box, origin);
  return {
    onLayout,
    onScreen: {
      top: (onLayout.top - origin.offsetTop) * layout.zoom,
      bottom: (onLayout.bottom - origin.offsetTop) * layout.zoom,
    },
    topInDocument: box.top - origin.documentTop + innerScroll,
    topInLayout: onLayout.top + innerScroll,
  };
}

export function isFieldInSight(place: FieldPlace, visible: VerticalSpan | null): boolean {
  return visible !== null && !isFieldOffScreen(place.onLayout, visible);
}

export function hasMemberMovedField(
  before: FieldPlace,
  now: FieldPlace,
  shownHeight: number,
): boolean {
  const isShownWhereItWas = !isFieldOffScreen(before.onScreen, { top: 0, bottom: shownHeight });
  const shifts = [now.topInDocument - before.topInDocument, now.topInLayout - before.topInLayout];
  const hasKeptItsPlace = shifts.some((shift) => Math.abs(shift) <= PINNED_EDGE_TOLERANCE_PX);
  return isShownWhereItWas && hasKeptItsPlace;
}

export function isFieldLeftByMember(
  { before, now }: { readonly before: FieldPlace | null; readonly now: FieldPlace | null },
  { visible, shownHeight }: { readonly visible: VerticalSpan | null; readonly shownHeight: number },
): boolean {
  if (before === null || now === null || isFieldInSight(now, visible)) return false;
  return hasMemberMovedField(before, now, shownHeight);
}

export interface ScreenSpans {
  readonly visible: VerticalSpan | null;
  readonly layout: UnzoomedLayout;
}

export interface PlacedElements {
  readonly tabBar: VerticalSpan | null;
  readonly focusedField: VerticalSpan | null;
}

export interface PlacementBreachFound {
  readonly breach: ScreenPlacementBreach;
  readonly element: VerticalSpan;
}

export function listScreenPlacementBreaches(
  placed: PlacedElements,
  { visible, layout }: ScreenSpans,
): PlacementBreachFound[] {
  const { tabBar, focusedField } = placed;
  const breaches: PlacementBreachFound[] = [];
  if (tabBar !== null && isTabBarOffLayoutBottom(tabBar, layout)) {
    breaches.push({ breach: 'tab-bar-off-layout-bottom', element: tabBar });
  }
  if (focusedField !== null && visible !== null && isFieldOffScreen(focusedField, visible)) {
    breaches.push({ breach: 'focused-field-off-screen', element: focusedField });
  }
  return breaches;
}

export type FirstSeen = ReadonlyMap<ScreenPlacementBreach, number>;

export interface BreachesByAge {
  readonly firstSeen: FirstSeen;
  readonly lasting: readonly PlacementBreachFound[];
  readonly isOneRecent: boolean;
}

export function sortBreachesByAge(
  found: readonly PlacementBreachFound[],
  before: FirstSeen,
  now: number,
): BreachesByAge {
  const dated = found.map((each) => ({ each, since: before.get(each.breach) ?? now }));
  const firstSeen = new Map(dated.map(({ each, since }) => [each.breach, since]));
  const lasting = dated
    .filter(({ since }) => now - since >= LASTING_BREACH_MS)
    .map(({ each }) => each);
  return { firstSeen, lasting, isOneRecent: lasting.length < found.length };
}
