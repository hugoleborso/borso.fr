import { type FocusItem, focusTitleSchema, MAXIMUM_FOCUS_ITEMS } from '@domain/focus.core';
import { foldForSearch } from '@domain/search.core';
import { addDaysToIsoDay } from '../../lib/calendar-day.utils';

export interface FocusCandidateShape {
  readonly title: string;
  readonly why: string | null;
  readonly horizon: string | null;
  readonly topic: string | null;
}

export type FocusSelection = readonly number[];

export const FOCUS_PATH = '/focus';

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}/;
const DAYS_IN_A_WEEK = 7;
const MONDAY = 1;
const NOON_UTC = 'T12:00:00Z';

// @FollowsBlueprint core-view-projection
export function toggleCandidate(selection: FocusSelection, index: number): number[] {
  if (selection.includes(index)) return selection.filter((kept) => kept !== index);
  if (selection.length >= MAXIMUM_FOCUS_ITEMS) return [...selection];
  return [...selection, index];
}

export function selectRank(selection: FocusSelection, index: number): number | null {
  const position = selection.indexOf(index);
  return position === -1 ? null : position + 1;
}

export function canValidateSelection(selection: FocusSelection): boolean {
  return selection.length > 0;
}

function foldTitle(title: string): string {
  return foldForSearch(title.trim());
}

function toCandidate(focusItem: FocusItem): FocusCandidateShape {
  return {
    title: focusItem.title,
    why: focusItem.why ?? null,
    horizon: focusItem.horizon ?? null,
    topic: focusItem.topic ?? null,
  };
}

export function buildChoiceList(
  currentItems: readonly FocusItem[],
  candidates: readonly FocusCandidateShape[],
): FocusCandidateShape[] {
  const current = currentItems.map(toCandidate);
  const currentTitles = new Set(current.map((item) => foldTitle(item.title)));
  return [
    ...current,
    ...candidates.filter((candidate) => !currentTitles.has(foldTitle(candidate.title))),
  ];
}

export function selectInitialSelection(currentItemCount: number): number[] {
  return Array.from({ length: currentItemCount }, (_unused, index) => index);
}

export function readOwnTitle(
  list: readonly FocusCandidateShape[],
  typedTitle: string,
): string | null {
  const title = focusTitleSchema.safeParse(typedTitle);
  if (!title.success) return null;
  const folded = foldTitle(title.data);
  return list.some((candidate) => foldTitle(candidate.title) === folded) ? null : title.data;
}

export function addOwnCandidate(
  list: readonly FocusCandidateShape[],
  selection: FocusSelection,
  title: string,
): { list: FocusCandidateShape[]; selection: number[] } {
  const appended = [...list, { title, why: null, horizon: null, topic: null }];
  return { list: appended, selection: toggleCandidate(selection, list.length) };
}

export function selectWeekStart(generatedAt: string | null): string | null {
  const day = ISO_DAY_PATTERN.exec(String(generatedAt))?.[0];
  if (day === undefined) return null;
  const weekday = new Date(`${day}${NOON_UTC}`).getUTCDay();
  return addDaysToIsoDay(day, (MONDAY - weekday + DAYS_IN_A_WEEK) % DAYS_IN_A_WEEK);
}

export function readHorizon(
  candidate: FocusCandidateShape,
  editedHorizons: ReadonlyMap<number, string>,
  index: number,
): string {
  return editedHorizons.get(index) ?? candidate.horizon ?? '';
}

export function buildFocusItems(
  candidates: readonly FocusCandidateShape[],
  selection: FocusSelection,
  editedHorizons: ReadonlyMap<number, string>,
): FocusItem[] {
  return selection.flatMap((index) => {
    const candidate = candidates[index];
    if (candidate === undefined) return [];
    const horizon = readHorizon(candidate, editedHorizons, index);
    return [
      {
        title: candidate.title,
        ...(candidate.why === null ? {} : { why: candidate.why }),
        ...(horizon === '' ? {} : { horizon }),
        ...(candidate.topic === null ? {} : { topic: candidate.topic }),
      },
    ];
  });
}
