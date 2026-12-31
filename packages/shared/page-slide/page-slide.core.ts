export interface AnnouncedArea {
  readonly offsetTop: number;
  readonly height: number;
  readonly scale: number;
}

export const PAGE_SLIDE_PROPERTY = '--page-slide';

// @FollowsBlueprint core-decision
export function readPageSlide(area: AnnouncedArea, layoutHeight: number): number {
  if (area.scale !== 1) return 0;
  return Math.min(Math.max(area.offsetTop, 0), Math.max(layoutHeight - area.height, 0));
}

export function describeTranslation(slide: number): string {
  return slide === 0 ? '' : `0 ${String(slide)}px`;
}
