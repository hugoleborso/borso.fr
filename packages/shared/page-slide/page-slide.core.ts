export interface AnnouncedArea {
  readonly offsetTop: number;
  readonly height: number;
  readonly scale: number;
}

export const PAGE_SLIDE_PROPERTY = '--page-slide';
const GIVEN_BACK_SHARE = 0.5;

// @FollowsBlueprint core-decision
export function readPageSlide(area: AnnouncedArea, layoutHeight: number): number {
  if (area.scale !== 1) return 0;
  return Math.min(Math.max(area.offsetTop, 0), Math.max(layoutHeight - area.height, 0));
}

export interface PageTops {
  readonly documentTop: number;
  readonly pageTop: number;
  readonly offsetTop: number;
  readonly fixedTop: number;
}

export function readSlideStillHeld(announced: number, tops: PageTops): number {
  const topOfSlidPage = tops.documentTop + tops.pageTop - tops.offsetTop;
  const givenBack = tops.fixedTop - topOfSlidPage;
  return givenBack > announced * GIVEN_BACK_SHARE ? 0 : announced;
}

export function describeTranslation(slide: number): string {
  return slide === 0 ? '' : `0 ${String(slide)}px`;
}
