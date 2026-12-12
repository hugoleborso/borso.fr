// @FollowsBlueprint ref-callback-browser-api
const NEAREST_EDGE: ScrollIntoViewOptions = { block: 'nearest', inline: 'nearest' };

export function revealOpenTab(tabButton: HTMLElement | null): void {
  tabButton?.scrollIntoView(NEAREST_EDGE);
}
