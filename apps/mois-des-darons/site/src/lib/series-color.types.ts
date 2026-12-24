export const SERIES_COLORS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

// @FollowsBlueprint domain-types-module
export type SeriesColor = (typeof SERIES_COLORS)[number] | 'other';
