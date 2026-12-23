/** @Feature band */

export const BAND_PAGE_PART_PARAM = 'view';
const BAND_PAGE_PARTS = ['menu', 'links'] as const;
export type BandPagePart = (typeof BAND_PAGE_PARTS)[number];
const DEFAULT_BAND_PAGE_PART: BandPagePart = 'menu';

// @FollowsBlueprint core-view-intent
export function readBandPagePart(value: string | null): BandPagePart {
  return BAND_PAGE_PARTS.find((part) => part === value) ?? DEFAULT_BAND_PAGE_PART;
}
