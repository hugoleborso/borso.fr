/** @Feature shell */

export const PINNED_EDGE_TOLERANCE_PX = 2;
export const MINIMUM_VISIBLE_FIELD_PX = 16;
export const SETTLE_DELAY_MS = 400;

export interface VerticalSpan {
  readonly top: number;
  readonly bottom: number;
}

export interface VisibleArea {
  readonly offsetTop: number;
  readonly height: number;
}

export type ScreenPlacementBreach = 'tab-bar-off-visible-bottom' | 'focused-field-off-screen';

export interface ScreenPlacementMeasurement {
  readonly element: VerticalSpan;
  readonly visible: VerticalSpan;
  readonly layoutHeight: number;
}

// @FollowsBlueprint core-decision
export function visibleSpanOf(area: VisibleArea, layoutHeight: number): VerticalSpan | null {
  if (area.height <= 0) return null;
  const furthestOffset = Math.max(layoutHeight - area.height, 0);
  const top = Math.min(Math.max(area.offsetTop, 0), furthestOffset);
  return { top, bottom: top + area.height };
}

export function isVisibleAreaBouncing(area: VisibleArea, visible: VerticalSpan): boolean {
  return Math.abs(area.offsetTop - visible.top) > PINNED_EDGE_TOLERANCE_PX;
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

function isRendered(span: VerticalSpan): boolean {
  return span.bottom > span.top;
}

export function isTabBarOffVisibleBottom(bar: VerticalSpan, visible: VerticalSpan): boolean {
  return isRendered(bar) && Math.abs(bar.bottom - visible.bottom) > PINNED_EDGE_TOLERANCE_PX;
}

export function isFieldOffScreen(field: VerticalSpan, visible: VerticalSpan): boolean {
  const shownHeight = Math.min(field.bottom, visible.bottom) - Math.max(field.top, visible.top);
  const expectedHeight = Math.min(MINIMUM_VISIBLE_FIELD_PX, field.bottom - field.top);
  return isRendered(field) && shownHeight < expectedHeight;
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
  visible: VerticalSpan,
): PlacementBreachFound[] {
  const { tabBar, focusedField } = placed;
  const breaches: PlacementBreachFound[] = [];
  if (tabBar !== null && isTabBarOffVisibleBottom(tabBar, visible)) {
    breaches.push({ breach: 'tab-bar-off-visible-bottom', element: tabBar });
  }
  if (focusedField !== null && isFieldOffScreen(focusedField, visible)) {
    breaches.push({ breach: 'focused-field-off-screen', element: focusedField });
  }
  return breaches;
}
