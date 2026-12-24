/** @Feature songs */

export const SONG_VIEW_TAB_PARAM = 'tab';
export const SONG_VIEW_TABS = ['info', 'lineup', 'chords', 'takes'] as const;
export const SONG_PAGE_TABS = ['info', 'notes', 'chords', 'takes', 'links'] as const;
export type SongPageTab = (typeof SONG_PAGE_TABS)[number];
export type SongEntryTab = (typeof SONG_VIEW_TABS)[number];
export type SongViewTab = SongEntryTab | SongPageTab;

const TABS_FILLING_THE_SCREEN: ReadonlySet<SongPageTab> = new Set([
  'info',
  'notes',
  'chords',
  'links',
]);

// @FollowsBlueprint core-decision
export function readSongPageTab(requested: string | null, isTakeSelected: boolean): SongPageTab {
  const named = SONG_PAGE_TABS.find((tab) => tab === requested);
  if (named !== undefined) return named;
  return isTakeSelected ? 'takes' : 'info';
}

// @FollowsBlueprint core-decision
export function isTabFillingScreen(tab: SongPageTab): boolean {
  return TABS_FILLING_THE_SCREEN.has(tab);
}

export function isTakesTab(tab: SongViewTab): boolean {
  return tab === 'takes';
}

export function readTakeCountOfTab(tab: SongViewTab, takeCount: number | null): number | null {
  return isTakesTab(tab) ? takeCount : null;
}
