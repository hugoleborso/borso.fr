import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';
import type { Mode } from '@domain/game-settings.types';
import type { HistoryEntry } from '@site/lib/history/history.queries';

export type HistoryTab = 'all' | 'groups' | 'solo';

export type ModeFilter = 'all' | Mode;

interface HistoryGames {
  readonly games: readonly HistoryEntry[];
}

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
  pages: readonly HistoryGames[],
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

export interface HistoryScreenFacts {
  readonly history: QueryRead<{ readonly pages: readonly HistoryGames[] }> & {
    readonly isLoadingError: boolean;
    readonly isFetchNextPageError: boolean;
  };
  readonly tab: HistoryTab;
  readonly mode: ModeFilter;
}

export interface HistoryScreenView {
  readonly rows: readonly HistoryEntry[];
  readonly isFailureShown: boolean;
  readonly isNoGameNoted: boolean;
}

export function describeHistoryScreen({
  history,
  tab,
  mode,
}: HistoryScreenFacts): HistoryScreenView {
  const rows = listHistoryRows(history.data?.pages ?? [], tab, mode);
  return {
    rows,
    isFailureShown: history.isLoadingError || history.isFetchNextPageError,
    isNoGameNoted: hasRead(history) && rows.length === 0,
  };
}
