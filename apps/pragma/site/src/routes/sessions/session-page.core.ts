/** @Feature sessions */

import type { CoverTile } from '@domain/source-track.core';
import { bandDayOf } from '@domain/session-schedule.core';
import type { Lineup } from '@domain/lineup.core';
import { findKnown, type RowsById } from '../../lib/found-row.utils';
import { type DatedSession, selectUpcomingConcerts } from '@domain/upcoming-concerts.core';
import { sumKnownDurations } from '../../components/molecules/song-duration.utils';
import {
  compactLineup,
  lineupOf,
  type SetlistEditorSong,
} from '../../components/organisms/setlist-editor.utils';

export const SETLIST_PREVIEW_SIZE = 3;

export interface PreviewEntry {
  readonly id: string;
  readonly songId: string;
  readonly position: number;
  readonly lineupOverride: Lineup | null;
}

export interface PreviewSong extends SetlistEditorSong {
  readonly durationSeconds?: number | null;
}

export interface SetlistPreviewRow {
  readonly entryId: string;
  readonly songId: string;
  readonly title: string;
  readonly deezerAlbumId: string | null;
  readonly sourceTracks: readonly CoverTile[];
  readonly lineup: Readonly<Record<string, readonly string[]>> | null;
}

export interface SetlistPreview {
  readonly songCount: number;
  readonly totalSeconds: number | null;
  readonly rows: readonly SetlistPreviewRow[];
}

function byPosition(left: PreviewEntry, right: PreviewEntry): number {
  return left.position - right.position;
}

// @FollowsBlueprint core-view-projection
export function buildSetlistPreview(
  entries: readonly PreviewEntry[],
  songsById: RowsById<PreviewSong>,
): SetlistPreview {
  const ordered = [...entries].sort(byPosition);
  const rows = ordered.slice(0, SETLIST_PREVIEW_SIZE).map((entry): SetlistPreviewRow => {
    const song = findKnown(songsById, entry.songId);
    const lineup = compactLineup(lineupOf(entry, songsById));
    return {
      entryId: entry.id,
      songId: entry.songId,
      title: song?.title ?? '',
      deezerAlbumId: song?.deezerAlbumId ?? null,
      sourceTracks: song?.sourceTracks ?? [],
      lineup,
    };
  });
  return {
    songCount: ordered.length,
    totalSeconds: sumKnownDurations(
      ordered.map((entry) => findKnown(songsById, entry.songId)?.durationSeconds),
    ),
    rows,
  };
}

export interface SessionTake {
  readonly id: string;
  readonly songId: string;
}

export interface SessionTakeGroup<TTake extends SessionTake> {
  readonly songId: string;
  readonly songTitle: string;
  readonly takes: readonly TTake[];
}

// @FollowsBlueprint core-view-projection
export function groupTakesBySong<TTake extends SessionTake>(
  takes: readonly TTake[],
  songTitleOf: (songId: string) => string,
): readonly SessionTakeGroup<TTake>[] {
  const songIds = [...new Set(takes.map((take) => take.songId))];
  return songIds.map((songId) => ({
    songId,
    songTitle: songTitleOf(songId),
    takes: takes.filter((take) => take.songId === songId),
  }));
}

export function findSelectedTake<TTake extends SessionTake>(
  takes: readonly TTake[],
  selectedTakeId: string | null,
): TTake | null {
  return takes.find((take) => take.id === selectedTakeId) ?? null;
}

// @FollowsBlueprint core-decision
export function toggleTakeSelection(
  selectedTakeId: string | null,
  tappedTakeId: string,
): string | null {
  return selectedTakeId === tappedTakeId ? null : tappedTakeId;
}

export interface PreparedConcertPickerInput {
  readonly sessionDate: string;
  readonly preparedConcertId: string | null;
  readonly now: Date;
}

// @FollowsBlueprint core-decision
export function isPreparedConcertPickerShown(input: PreparedConcertPickerInput): boolean {
  const isPast = bandDayOf(input.sessionDate) < bandDayOf(input.now);
  return !isPast || input.preparedConcertId !== null;
}

export function listPreparableConcerts<TSession extends DatedSession & { readonly id: string }>(
  sessions: readonly TSession[],
  preparedConcertId: string | null,
  nowEpochMs: number,
): TSession[] {
  const upcoming = new Set(selectUpcomingConcerts(sessions, nowEpochMs));
  return sessions.filter((session) => upcoming.has(session) || session.id === preparedConcertId);
}

export interface SessionPills {
  readonly practicePath: string | null;
  readonly setlistPath: string | null;
  readonly setlistVariant: 'primary' | 'secondary';
  readonly setlistLabelKey: 'home.openSetlist' | 'sessions.setlist';
  readonly isAddSetlistShown: boolean;
  readonly isAddAnotherSetlistShown: boolean;
  readonly chooseSongsVariant: 'primary' | 'secondary' | null;
  readonly isOrderSongsShown: boolean;
}

const NO_PILLS: SessionPills = {
  practicePath: null,
  setlistPath: null,
  setlistVariant: 'primary',
  setlistLabelKey: 'home.openSetlist',
  isAddSetlistShown: false,
  isAddAnotherSetlistShown: false,
  chooseSongsVariant: null,
  isOrderSongsShown: false,
};

const FEWEST_SONGS_TO_ORDER = 2;

export interface SessionPrimaryActionsInput {
  readonly isLoading: boolean;
  readonly isPractice: boolean;
  readonly sessionId: string;
  readonly firstSetlistId: string | null;
  readonly isPracticeModeOffered: boolean;
  readonly practiceSongCount: number;
  readonly view: SessionView;
}

export function buildPracticePath(sessionId: string): string {
  return `/sessions/${sessionId}/practice`;
}

function selectPracticePills(input: SessionPrimaryActionsInput): SessionPills {
  const isSongsView = input.view === 'songs';
  const isOrderSongsShown = isSongsView && input.practiceSongCount >= FEWEST_SONGS_TO_ORDER;
  if (!input.isPracticeModeOffered) {
    return { ...NO_PILLS, chooseSongsVariant: isSongsView ? 'primary' : null, isOrderSongsShown };
  }
  return {
    ...NO_PILLS,
    practicePath: buildPracticePath(input.sessionId),
    chooseSongsVariant: isSongsView ? 'secondary' : null,
    isOrderSongsShown,
  };
}

// @FollowsBlueprint core-view-intent
export function selectSessionPills(input: SessionPrimaryActionsInput): SessionPills {
  if (input.isLoading) return NO_PILLS;
  if (input.isPractice) return selectPracticePills(input);
  const practicePath =
    input.isPracticeModeOffered && input.firstSetlistId !== null
      ? buildPracticePath(input.sessionId)
      : null;
  if (input.view !== 'setlist') return { ...NO_PILLS, practicePath };
  if (input.firstSetlistId === null) return { ...NO_PILLS, isAddSetlistShown: true };
  const setlistPills = {
    ...NO_PILLS,
    practicePath,
    setlistPath: `/setlists/${input.firstSetlistId}`,
    isAddAnotherSetlistShown: true,
  };
  if (practicePath === null) return setlistPills;
  return {
    ...setlistPills,
    setlistVariant: 'secondary',
    setlistLabelKey: 'sessions.setlist',
  };
}

const FEWEST_ACTIONS_OF_A_CROWDED_ROW = 3;

function countShownPills(pills: SessionPills): number {
  return [
    pills.practicePath !== null,
    pills.setlistPath !== null,
    pills.isAddSetlistShown,
    pills.isAddAnotherSetlistShown,
    pills.chooseSongsVariant !== null,
    pills.isOrderSongsShown,
  ].filter((isShown) => isShown).length;
}

// @FollowsBlueprint core-decision
export function isSessionPillRowCrowded(pills: SessionPills): boolean {
  return countShownPills(pills) >= FEWEST_ACTIONS_OF_A_CROWDED_ROW;
}

// @FollowsBlueprint core-decision
export function isSessionPillRowEmpty(pills: SessionPills): boolean {
  return countShownPills(pills) === 0;
}

export type PillVariant = 'primary' | 'secondary';
export type PillLabel = 'icon-only' | 'wide-only' | 'always';

// @FollowsBlueprint core-decision
export function selectPillLabel(variant: PillVariant, isRowCrowded: boolean): PillLabel {
  if (variant === 'primary') return 'always';
  return isRowCrowded ? 'icon-only' : 'wide-only';
}

export const SESSION_VIEW_PARAM = 'view';
export const SESSION_VIEWS = [
  'setlist',
  'songs',
  'tasks',
  'takes',
  'details',
  'public',
  'registrations',
] as const;
export type SessionView = (typeof SESSION_VIEWS)[number];
const DEFAULT_SESSION_VIEW: SessionView = 'setlist';

export interface SessionViewsInput {
  readonly isConcert: boolean;
  readonly isPractice: boolean;
  readonly isPickerShown: boolean;
}

// @FollowsBlueprint core-decision
export function listSessionViews(input: SessionViewsInput): readonly SessionView[] {
  const firstView: SessionView = input.isPractice ? 'songs' : 'setlist';
  const views: SessionView[] = [firstView, 'tasks', 'takes'];
  const hasDetails = input.isConcert || input.isPickerShown;
  const withDetails: SessionView[] = hasDetails ? [...views, 'details'] : views;
  return input.isConcert ? [...withDetails, 'public', 'registrations'] : withDetails;
}

// @FollowsBlueprint core-decision
export function readSessionView(
  requested: string | null,
  views: readonly SessionView[],
): SessionView {
  return views.find((view) => view === requested) ?? views[0] ?? DEFAULT_SESSION_VIEW;
}
