import type { Mode } from '@domain/game-settings.types';
import type { HistoryEntry } from '@site/lib/history/history.queries';

export type HistoryTab = 'all' | 'groups' | 'solo';

export type ModeFilter = 'all' | Mode;

function isSolo(entry: HistoryEntry): boolean {
  return entry.seats.every((seat) => seat.seat === entry.ownSeat || seat.kind === 'bot');
}

const KEEPS_ENTRY: Readonly<Record<HistoryTab, (entry: HistoryEntry) => boolean>> = {
  all: () => true,
  groups: (entry) => entry.groupId !== null,
  solo: isSolo,
};

// @FollowsBlueprint core-view-projection
export function listHistoryRows(
  pages: readonly { readonly games: readonly HistoryEntry[] }[],
  tab: HistoryTab,
  mode: ModeFilter,
): HistoryEntry[] {
  return pages
    .flatMap((page) => page.games)
    .filter((entry) => KEEPS_ENTRY[tab](entry) && (mode === 'all' || entry.mode === mode));
}

const NEXT_MODE_FILTER: Readonly<Record<ModeFilter, ModeFilter>> = {
  all: 'classic',
  classic: 'rush',
  rush: 'all',
};

export function selectNextModeFilter(mode: ModeFilter): ModeFilter {
  return NEXT_MODE_FILTER[mode];
}
