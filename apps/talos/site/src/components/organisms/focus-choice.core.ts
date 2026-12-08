import { type FocusItem, MAXIMUM_FOCUS_ITEMS } from '@domain/focus.core';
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
const ISO_DAY_LENGTH = 10;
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

export function selectRequiredCount(candidateCount: number): number {
  return Math.min(MAXIMUM_FOCUS_ITEMS, candidateCount);
}

export function selectWeekStart(generatedAt: string | null): string | null {
  if (generatedAt === null || !ISO_DAY_PATTERN.test(generatedAt)) return null;
  const day = generatedAt.slice(0, ISO_DAY_LENGTH);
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
